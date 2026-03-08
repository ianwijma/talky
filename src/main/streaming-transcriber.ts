import { app } from 'electron';
import { join } from 'path';
import { writeFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { whisperEngine } from './whisper-engine';
import { broadcast } from './ipc';
import { AUDIO_CONFIG, float32ToWav } from '../shared/audio-types';
import type { WhisperModelSize } from '../shared/types';

interface AudioBuffer {
  samples: Float32Array[];
  totalSamples: number;
}

interface TranscriberConfig {
  model: WhisperModelSize;
  language: string;
  threads: number;
}

type TranscriberState = 'idle' | 'recording' | 'processing' | 'downloading';

const STREAMING_INTERVAL_MS = 2000;
const SAMPLE_RATE = 16000;

class StreamingTranscriber {
  private state: TranscriberState = 'idle';
  private audioBuffer: AudioBuffer = { samples: [], totalSamples: 0 };
  private processedSamples: number = 0;
  private config: TranscriberConfig;
  private tempDir: string;
  private partialTranscription: string = '';
  private showProgressTimer: NodeJS.Timeout | null = null;
  private streamingTimer: NodeJS.Timeout | null = null;
  private isTranscribing: boolean = false;
  
  constructor(config: TranscriberConfig) {
    this.config = config;
    this.tempDir = join(app.getPath('userData'), 'temp');
    
    if (!existsSync(this.tempDir)) {
      mkdirSync(this.tempDir, { recursive: true });
    }
  }
  
  setConfig(config: Partial<TranscriberConfig>) {
    this.config = { ...this.config, ...config };
  }
  
  getState(): TranscriberState {
    return this.state;
  }
  
  startRecording() {
    console.log('StreamingTranscriber.startRecording called, current state:', this.state);
    if (this.state !== 'idle') {
      console.log('Not idle, skipping startRecording');
      return;
    }
    
    if (!whisperEngine.isReady()) {
      console.error('Whisper engine not ready');
      broadcast('transcription:error', 'Whisper engine not ready. Please wait for model to load.');
      return;
    }
    
    this.state = 'recording';
    this.audioBuffer = { samples: [], totalSamples: 0 };
    this.processedSamples = 0;
    this.partialTranscription = '';
    
    broadcast('transcription:partial', '');
    console.log('Transcriber ready for audio chunks');
    
    this.startStreamingTimer();
  }
  
  private startStreamingTimer() {
    this.streamingTimer = setInterval(() => {
      this.processNewAudio();
    }, STREAMING_INTERVAL_MS);
  }
  
  private async processNewAudio() {
    if (this.state !== 'recording' || this.isTranscribing) {
      return;
    }
    
    const unprocessedSamples = this.audioBuffer.totalSamples - this.processedSamples;
    if (unprocessedSamples < SAMPLE_RATE) {
      return;
    }
    
    this.isTranscribing = true;
    
    try {
      const result = await this.transcribeChunk();
      if (result) {
        this.processedSamples = this.audioBuffer.totalSamples;
      }
    } catch (error) {
      console.error('Streaming transcription error:', error);
    } finally {
      this.isTranscribing = false;
    }
  }
  
  private async transcribeChunk(): Promise<boolean> {
    const samples = this.mergeSamples();
    const unprocessedStart = this.processedSamples;
    const unprocessedEnd = this.audioBuffer.totalSamples;
    
    if (unprocessedEnd - unprocessedStart < SAMPLE_RATE) {
      return false;
    }
    
    const chunkSamples = samples.slice(unprocessedStart, unprocessedEnd);
    const wavBuffer = float32ToWav(chunkSamples, AUDIO_CONFIG);
    
    const timestamp = Date.now();
    const audioPath = join(this.tempDir, `chunk-${timestamp}.wav`);
    
    writeFileSync(audioPath, Buffer.from(wavBuffer));
    
    try {
      const result = await whisperEngine.transcribe(Buffer.from(wavBuffer), audioPath, {
        model: this.config.model,
        language: this.config.language,
        onPartial: (text) => {
          if (text && text !== this.partialTranscription) {
            this.partialTranscription = text;
            broadcast('transcription:partial', text);
          }
        },
      });
      
      if (result.text && result.text !== this.partialTranscription) {
        this.partialTranscription = result.text;
        broadcast('transcription:partial', result.text);
      }
      
      return true;
    } finally {
      if (existsSync(audioPath)) {
        try {
          unlinkSync(audioPath);
        } catch (e) {
          console.error('Failed to cleanup temp file:', e);
        }
      }
    }
  }
  
  addAudioChunk(samples: Float32Array) {
    if (this.state !== 'recording') {
      return;
    }
    
    this.audioBuffer.samples.push(samples);
    this.audioBuffer.totalSamples += samples.length;
    
    if (this.audioBuffer.totalSamples % 16000 < 4096) {
      console.log(`Audio buffer: ${this.audioBuffer.totalSamples} samples (${(this.audioBuffer.totalSamples / 16000).toFixed(1)}s)`);
    }
  }
  
  async stopRecording(): Promise<string> {
    if (this.state !== 'recording') {
      return '';
    }
    
    if (this.streamingTimer) {
      clearInterval(this.streamingTimer);
      this.streamingTimer = null;
    }
    
    while (this.isTranscribing) {
      await this.sleep(100);
    }
    
    const finalText = this.partialTranscription;
    
    console.log('Final transcription:', finalText);
    
    this.state = 'idle';
    this.audioBuffer = { samples: [], totalSamples: 0 };
    this.processedSamples = 0;
    this.partialTranscription = '';
    this.clearProgressTimer();
    
    return finalText;
  }
  
  cancel() {
    if (this.streamingTimer) {
      clearInterval(this.streamingTimer);
      this.streamingTimer = null;
    }
    whisperEngine.release();
    this.state = 'idle';
    this.audioBuffer = { samples: [], totalSamples: 0 };
    this.processedSamples = 0;
    this.partialTranscription = '';
    this.clearProgressTimer();
  }
  
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  private clearProgressTimer() {
    if (this.showProgressTimer) {
      clearTimeout(this.showProgressTimer);
      this.showProgressTimer = null;
    }
    broadcast('transcription:show-progress', false);
  }
  
  private mergeSamples(): Float32Array {
    const merged = new Float32Array(this.audioBuffer.totalSamples);
    let offset = 0;
    
    for (const samples of this.audioBuffer.samples) {
      merged.set(samples, offset);
      offset += samples.length;
    }
    
    return merged;
  }
}

let transcriberInstance: StreamingTranscriber | null = null;

export function initTranscriber(config: TranscriberConfig): StreamingTranscriber {
  transcriberInstance = new StreamingTranscriber(config);
  return transcriberInstance;
}

export function getTranscriber(): StreamingTranscriber | null {
  return transcriberInstance;
}

export type { TranscriberConfig, TranscriberState };
