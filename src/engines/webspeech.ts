import { BaseSTTEngine, WebSpeechConfig } from './types';
import type { RecordingState, STTEngineType } from '../shared/types';

export class WebSpeechEngine extends BaseSTTEngine {
  readonly name: STTEngineType = 'webspeech';
  readonly isLocal = false;
  readonly requiresDownload = false;

  private config: WebSpeechConfig;

  constructor(config: Partial<WebSpeechConfig> = {}) {
    super();
    
    this.config = {
      language: 'en-US',
      continuous: false,
      interimResults: false,
      ...config,
    };
  }

  async initialize(): Promise<void> {
    // Web Speech API doesn't require initialization in the main process
    // This would be handled in the renderer process
  }

  async isModelReady(): Promise<boolean> {
    // Web Speech API is always ready (browser-dependent)
    return true;
  }

  async startRecording(): Promise<void> {
    if (this._state === 'recording') {
      return;
    }

    this._state = 'recording';
    // Recording handled in renderer via Web Speech API
  }

  async stopRecording(): Promise<string> {
    if (this._state !== 'recording') {
      return '';
    }

    this._state = 'idle';
    // Result would come from renderer process
    return '';
  }

  setLanguage(lang: string) {
    this.config.language = lang;
  }
}
