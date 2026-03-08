import { app } from 'electron';
import { join } from 'path';
import { writeFileSync, unlinkSync, existsSync, mkdirSync, readFile } from 'fs';
import { whisperEngine } from './whisper-engine';
import { modelManager } from './model-manager';
import { broadcast } from './ipc';
import { AUDIO_CONFIG, float32ToWav } from '../shared/audio-types';
import type { WhisperModelSize, RecordingState } from '../shared/types';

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

class StreamingTranscriber {
  private state: TranscriberState = 'idle';
  private audioBuffer: AudioBuffer = { samples: [], totalSamples: 0 };
  private config: TranscriberConfig;
  private tempDir: string;
  private partialTranscription: string = '';
  private showProgressTimer: NodeJS.Timeout | null = null;
  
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
    
    this.state = 'recording';
    this.audioBuffer = { samples: [], totalSamples: 0 };
    this.partialTranscription = '';
    
    broadcast('transcription:partial', '');
    console.log('Transcriber ready for audio chunks');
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
    
    try {
      const modelReady = await this.ensureModelReady();
      if (!modelReady) {
        console.error('Failed to prepare model');
        broadcast('transcription:error', 'Failed to prepare model. Please check your internet connection.');
        this.state = 'idle';
        this.audioBuffer = { samples: [], totalSamples: 0 };
        broadcast('recording:state', 'idle');
        return '';
      }
      
      this.state = 'processing';
      broadcast('recording:state', 'processing');
      
      const result = await this.processAudio();
      return result;
    } catch (error) {
      console.error('Transcription error:', error);
      return '';
    } finally {
      this.state = 'idle';
      this.audioBuffer = { samples: [], totalSamples: 0 };
      this.clearProgressTimer();
    }
  }
  
  cancel() {
    whisperEngine.release();
    this.state = 'idle';
    this.audioBuffer = { samples: [], totalSamples: 0 };
    this.partialTranscription = '';
    this.clearProgressTimer();
  }
  
  private async ensureModelReady(): Promise<boolean> {
    const isDownloaded = await modelManager.isModelDownloaded(this.config.model);
    
    if (isDownloaded) {
      return true;
    }
    
    console.log(`Model ${this.config.model} not found, starting download...`);
    
    this.state = 'downloading';
    broadcast('recording:state', 'downloading');
    
    return this.downloadWithRetry();
  }
  
  private async downloadWithRetry(): Promise<boolean> {
    const maxRetries = 3;
    const delays = [1000, 2000, 4000];
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      console.log(`Download attempt ${attempt}/${maxRetries}`);
      
      const result = await modelManager.downloadModel(this.config.model, (progress) => {
        broadcast('model:download-progress', {
          ...progress,
          model: this.config.model,
          attempt,
          maxRetries,
        });
      });
      
      if (result.success) {
        console.log('Model downloaded successfully');
        return true;
      }
      
      console.error(`Download attempt ${attempt} failed:`, result.error);
      
      if (attempt < maxRetries) {
        const delay = delays[attempt - 1];
        console.log(`Retrying in ${delay}ms...`);
        await this.sleep(delay);
      }
    }
    
    console.error(`All ${maxRetries} download attempts failed`);
    return false;
  }
  
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  private async processAudio(): Promise<string> {
    if (this.audioBuffer.totalSamples === 0) {
      return '';
    }
    
    const { audioPath, audioBuffer } = await this.saveAudioToTemp();
    
    if (!audioPath || !audioBuffer) {
      return '';
    }
    
    this.showProgressTimer = setTimeout(() => {
      broadcast('transcription:show-progress', true);
    }, 5000);
    
    try {
      const result = await whisperEngine.transcribe(audioBuffer, audioPath, {
        model: this.config.model,
        language: this.config.language,
        onProgress: (progress) => {
          broadcast('transcription:progress', progress);
        },
        onPartial: (text) => {
          this.partialTranscription = text;
          broadcast('transcription:partial', text);
        },
      });
      
      return result.text;
    } finally {
      this.clearProgressTimer();
      
      if (audioPath && existsSync(audioPath)) {
        try {
          unlinkSync(audioPath);
        } catch (e) {
          console.error('Failed to cleanup temp file:', e);
        }
      }
      
      const txtPath = audioPath.replace(/\.[^.]+$/, '.txt');
      if (existsSync(txtPath)) {
        try {
          unlinkSync(txtPath);
        } catch (e) {
          console.error('Failed to cleanup txt file:', e);
        }
      }
    }
  }
  
  private clearProgressTimer() {
    if (this.showProgressTimer) {
      clearTimeout(this.showProgressTimer);
      this.showProgressTimer = null;
    }
    broadcast('transcription:show-progress', false);
  }
  
  private async saveAudioToTemp(): Promise<{ audioPath: string | null; audioBuffer: Buffer | null }> {
    try {
      const mergedSamples = this.mergeSamples();
      const wavBuffer = float32ToWav(mergedSamples, AUDIO_CONFIG);
      
      const timestamp = Date.now();
      const audioPath = join(this.tempDir, `recording-${timestamp}.wav`);
      
      writeFileSync(audioPath, Buffer.from(wavBuffer));
      
      return { audioPath, audioBuffer: Buffer.from(wavBuffer) };
    } catch (error) {
      console.error('Failed to save audio:', error);
      return { audioPath: null, audioBuffer: null };
    }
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
