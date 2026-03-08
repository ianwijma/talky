import { app } from 'electron';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { BaseSTTEngine, VoskConfig } from './types';
import type { RecordingState, STTEngineType } from '../shared/types';

export class VoskEngine extends BaseSTTEngine {
  readonly name: STTEngineType = 'vosk';
  readonly isLocal = true;
  readonly requiresDownload = true;

  private config: VoskConfig;
  private modelDir: string;
  private recognizer: any = null;

  constructor(config: Partial<VoskConfig> = {}) {
    super();
    
    const userDataPath = app.getPath('userData');
    this.modelDir = join(userDataPath, 'models', 'vosk');
    
    this.config = {
      modelPath: join(this.modelDir, 'vosk-model-small-en-us'),
      sampleRate: 16000,
      ...config,
    };

    if (!existsSync(this.modelDir)) {
      mkdirSync(this.modelDir, { recursive: true });
    }
  }

  async initialize(): Promise<void> {
    const modelReady = await this.isModelReady();
    if (!modelReady) {
      throw new Error('Vosk model not downloaded. Please download the model first.');
    }
  }

  async isModelReady(): Promise<boolean> {
    return existsSync(this.config.modelPath);
  }

  async startRecording(): Promise<void> {
    if (this._state === 'recording') {
      return;
    }

    this._state = 'recording';
    // Audio recording will be handled separately
  }

  async stopRecording(): Promise<string> {
    if (this._state !== 'recording') {
      return '';
    }

    this._state = 'processing';

    try {
      const transcription = await this.processAudio();
      return transcription;
    } finally {
      this._state = 'idle';
    }
  }

  private async processAudio(): Promise<string> {
    // Placeholder implementation
    return 'Transcribed text from Vosk';
  }

  async downloadModel(onProgress: (progress: number) => void): Promise<void> {
    if (await this.isModelReady()) {
      onProgress(100);
      return;
    }

    // Simulate download progress
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(resolve => setTimeout(resolve, 100));
      onProgress(i);
    }
  }
}
