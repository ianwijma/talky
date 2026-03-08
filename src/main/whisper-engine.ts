import { whisperNative } from './whisper-native';
import { whisperCLI } from './whisper-cli';
import { modelManager } from './model-manager';
import type { WhisperModelSize } from '../shared/types';

type EngineType = 'native' | 'cli' | 'none';

interface TranscriptionOptions {
  model: WhisperModelSize;
  language: string;
  onProgress?: (progress: number) => void;
  onPartial?: (text: string) => void;
}

interface TranscriptionResult {
  text: string;
  engine: EngineType;
}

class WhisperEngine {
  private preferredEngine: EngineType = 'none';
  private modelLoaded: boolean = false;
  private initializationPromise: Promise<boolean> | null = null;
  
  async initialize(model: WhisperModelSize): Promise<boolean> {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }
    
    this.initializationPromise = this._doInitialize(model);
    return this.initializationPromise;
  }
  
  private async _doInitialize(model: WhisperModelSize): Promise<boolean> {
    const modelExists = await modelManager.isModelDownloaded(model);
    
    if (!modelExists) {
      console.log('Model not downloaded yet, cannot initialize engine');
      this.preferredEngine = 'none';
      this.modelLoaded = false;
      return false;
    }
    
    if (whisperNative.isAvailable()) {
      console.log('Native whisper available, attempting to load model...');
      const loaded = await whisperNative.loadModel(model);
      if (loaded) {
        this.preferredEngine = 'native';
        this.modelLoaded = true;
        console.log('Using native whisper engine (model kept in memory)');
        return true;
      }
    }
    
    if (whisperCLI.isAvailable()) {
      console.log('Using CLI whisper engine (model loads each time)');
      this.preferredEngine = 'cli';
      this.modelLoaded = true;
      return true;
    }
    
    console.error('No whisper engine available');
    this.preferredEngine = 'none';
    this.modelLoaded = false;
    return false;
  }
  
  async switchModel(model: WhisperModelSize): Promise<boolean> {
    if (this.preferredEngine === 'native') {
      const loaded = await whisperNative.loadModel(model);
      if (loaded) {
        console.log(`Switched to model: ${model}`);
      }
      return loaded;
    }
    
    return true;
  }
  
  getEngineType(): EngineType {
    return this.preferredEngine;
  }
  
  isReady(): boolean {
    return this.modelLoaded && this.preferredEngine !== 'none';
  }
  
  getCurrentModel(): WhisperModelSize | null {
    return whisperNative.getCurrentModel();
  }
  
  async transcribe(
    audioBuffer: Buffer,
    audioPath: string,
    options: TranscriptionOptions
  ): Promise<TranscriptionResult> {
    if (this.preferredEngine === 'native' && whisperNative.isModelLoaded()) {
      try {
        const result = await whisperNative.transcribe(audioBuffer, audioPath, {
          language: options.language,
          onProgress: options.onProgress,
          onSegment: options.onPartial,
        });
        return { text: result.text, engine: 'native' };
      } catch (error) {
        console.error('Native transcription failed, falling back to CLI:', error);
      }
    }
    
    return await this.transcribeWithCLI(audioPath, options);
  }
  
  private async transcribeWithCLI(
    audioPath: string,
    options: TranscriptionOptions
  ): Promise<TranscriptionResult> {
    if (!whisperCLI.isAvailable()) {
      throw new Error('No whisper engine available');
    }
    
    const result = await whisperCLI.transcribeStreaming(audioPath, {
      model: options.model,
      language: options.language,
      threads: 4,
    }, {
      onPartial: options.onPartial || (() => {}),
      onFinal: () => {},
      onError: (e) => console.error('CLI transcription error:', e),
    });
    
    return { text: result.text, engine: 'cli' };
  }
  
  release(): void {
    whisperNative.unloadModel();
    this.modelLoaded = false;
  }
}

export const whisperEngine = new WhisperEngine();
export type { EngineType, TranscriptionOptions, TranscriptionResult };
