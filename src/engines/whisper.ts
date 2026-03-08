import { app } from 'electron';
import { join } from 'path';
import { spawn, ChildProcess } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { BaseSTTEngine, WhisperConfig } from './types';
import type { RecordingState, STTEngineType } from '../shared/types';
import { WHISPER_MODEL_URL } from '../shared/constants';

export class WhisperEngine extends BaseSTTEngine {
  readonly name: STTEngineType = 'whisper';
  readonly isLocal = true;
  readonly requiresDownload = true;

  private config: WhisperConfig;
  private whisperProcess: ChildProcess | null = null;
  private modelDir: string;
  private audioData: Buffer[] = [];
  private onTranscriptionCallback?: (text: string) => void;

  constructor(config: Partial<WhisperConfig> = {}) {
    super();
    
    const userDataPath = app.getPath('userData');
    this.modelDir = join(userDataPath, 'models', 'whisper');
    
    this.config = {
      modelPath: join(this.modelDir, 'ggml-base.bin'),
      language: 'en',
      threads: 4,
      ...config,
    };

    if (!existsSync(this.modelDir)) {
      mkdirSync(this.modelDir, { recursive: true });
    }
  }

  async initialize(): Promise<void> {
    const modelReady = await this.isModelReady();
    if (!modelReady) {
      throw new Error('Whisper model not downloaded. Please download the model first.');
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
    this.audioData = [];

    // Audio recording will be handled separately
    // This is a placeholder for the actual audio capture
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
    // This is a placeholder implementation
    // In a real implementation, we would:
    // 1. Save audio data to a temp WAV file
    // 2. Call whisper.cpp CLI or library
    // 3. Parse the transcription output
    
    return 'Transcribed text from Whisper';
  }

  async downloadModel(onProgress: (progress: number) => void): Promise<void> {
    const modelFileName = this.config.modelPath.split('/').pop() || 'ggml-base.bin';
    const modelUrl = `${WHISPER_MODEL_URL}/${modelFileName}`;

    if (await this.isModelReady()) {
      onProgress(100);
      return;
    }

    // Download implementation would go here
    // For now, simulate progress
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(resolve => setTimeout(resolve, 100));
      onProgress(i);
    }
  }

  setModelPath(path: string) {
    this.config.modelPath = path;
  }

  setLanguage(lang: string) {
    this.config.language = lang;
  }
}
