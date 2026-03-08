import type { STTEngine, RecordingState, STTEngineType } from '../shared/types';

export type { STTEngine, RecordingState, STTEngineType };

export interface WhisperConfig {
  modelPath: string;
  language: string;
  threads: number;
}

export interface VoskConfig {
  modelPath: string;
  sampleRate: number;
}

export interface WebSpeechConfig {
  language: string;
  continuous: boolean;
  interimResults: boolean;
}

export interface AudioChunk {
  data: Float32Array;
  sampleRate: number;
}

export interface TranscriptionResult {
  text: string;
  confidence: number;
  isFinal: boolean;
}

export abstract class BaseSTTEngine implements STTEngine {
  abstract readonly name: STTEngineType;
  abstract readonly isLocal: boolean;
  abstract readonly requiresDownload: boolean;
  
  protected _state: RecordingState = 'idle';
  protected _audioBuffer: Float32Array[] = [];
  
  get state(): RecordingState {
    return this._state;
  }

  abstract initialize(): Promise<void>;
  abstract startRecording(): Promise<void>;
  abstract stopRecording(): Promise<string>;
  abstract isModelReady(): Promise<boolean>;
  
  getState(): RecordingState {
    return this._state;
  }
  
  protected setState(newState: RecordingState) {
    this._state = newState;
  }
  
  downloadModel?(onProgress: (progress: number) => void): Promise<void>;
}
