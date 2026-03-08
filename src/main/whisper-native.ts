import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { modelManager } from './model-manager';
import type { WhisperModelSize } from '../shared/types';

interface TranscriptionOptions {
  language?: string;
  onProgress?: (progress: number) => void;
  onSegment?: (text: string) => void;
}

interface TranscriptionResult {
  text: string;
  segments: Array<{ start: number; end: number; text: string }>;
}

type WhisperModule = {
  Whisper: any;
  WhisperFullParams: any;
  WhisperSamplingStrategy: any;
  decodeAudioAsync: (buffer: Buffer, filename: string) => Promise<Float32Array>;
  decodeAudio: (buffer: Buffer, filename: string) => Float32Array;
};

let whisperModule: WhisperModule | null = null;

function loadWhisperModule(): WhisperModule | null {
  if (whisperModule) return whisperModule;
  
  try {
    whisperModule = require('@napi-rs/whisper');
    console.log('Native whisper module loaded successfully');
    return whisperModule;
  } catch (error) {
    console.error('Failed to load @napi-rs/whisper:', error);
    return null;
  }
}

class WhisperNative {
  private whisper: any = null;
  private currentModel: WhisperModelSize | null = null;
  private isLoading: boolean = false;
  
  isAvailable(): boolean {
    const module = loadWhisperModule();
    return module !== null;
  }
  
  isModelLoaded(): boolean {
    return this.whisper !== null;
  }
  
  getCurrentModel(): WhisperModelSize | null {
    return this.currentModel;
  }
  
  async loadModel(size: WhisperModelSize): Promise<boolean> {
    if (this.isLoading) {
      console.log('Model already loading, waiting...');
      return false;
    }
    
    if (this.currentModel === size && this.whisper) {
      console.log(`Model ${size} already loaded`);
      return true;
    }
    
    const modelPath = modelManager.getModelPathBySize(size);
    if (!existsSync(modelPath)) {
      console.error(`Model file not found: ${modelPath}`);
      return false;
    }
    
    this.isLoading = true;
    
    try {
      console.log(`Loading whisper model: ${size} from ${modelPath}...`);
      
      const module = loadWhisperModule();
      if (!module) {
        throw new Error('Whisper module not available');
      }
      
      const modelBuffer = await readFile(modelPath);
      this.whisper = new module.Whisper(modelBuffer);
      this.currentModel = size;
      
      console.log(`Model ${size} loaded successfully (${(modelBuffer.length / 1024 / 1024).toFixed(1)} MB)`);
      return true;
    } catch (error) {
      console.error('Failed to load whisper model:', error);
      this.whisper = null;
      this.currentModel = null;
      return false;
    } finally {
      this.isLoading = false;
    }
  }
  
  unloadModel(): void {
    this.whisper = null;
    this.currentModel = null;
    console.log('Whisper model unloaded');
  }
  
  async transcribe(
    audioBuffer: Buffer,
    fileName: string,
    options: TranscriptionOptions = {}
  ): Promise<TranscriptionResult> {
    const module = loadWhisperModule();
    
    if (!module || !this.whisper) {
      throw new Error('Whisper model not loaded');
    }
    
    console.log('Native transcribe: decoding audio...');
    const pcmBuffer = await module.decodeAudioAsync(audioBuffer, fileName);
    console.log('Native transcribe: running inference...');
    
    const params = new module.WhisperFullParams(module.WhisperSamplingStrategy.Greedy);
    params.language = options.language || 'en';
    params.printProgress = false;
    params.printRealtime = false;
    params.singleSegment = false;
    
    const segments: Array<{ start: number; end: number; text: string }> = [];
    
    if (options.onProgress) {
      params.onProgress = (progress: number) => {
        options.onProgress!(progress);
      };
    }
    
    if (options.onSegment) {
      params.onNewSegment = (segment: { start: number; end: number; text: string }) => {
        segments.push({
          start: segment.start,
          end: segment.end,
          text: segment.text,
        });
        options.onSegment!(segment.text);
      };
    }
    
    const text = this.whisper.full(params, pcmBuffer);
    console.log('Native transcribe: complete, text length:', text.length);
    
    return { text, segments };
  }
}

export const whisperNative = new WhisperNative();
export type { TranscriptionOptions, TranscriptionResult };
