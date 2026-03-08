export type STTEngineType = 'whisper' | 'vosk' | 'webspeech';

export type WhisperModelSize = 'tiny' | 'base' | 'small' | 'medium' | 'large';

export type OverlayMode = 'auto' | 'standard' | 'minimal' | 'hidden';

export type OverlayPosition = 'cursor' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type InsertMode = 'type' | 'clipboard';

export interface WhisperModel {
  name: string;
  size: WhisperModelSize;
  displayName: string;
  fileSizeMB: number;
  languages: string[];
}

export interface VoskModel {
  name: string;
  displayName: string;
  fileSizeMB: number;
  language: string;
  downloadUrl: string;
}

export interface AppSettings {
  configVersion: number;
  engine: STTEngineType;
  hotkey: string;
  whisperModel: WhisperModelSize;
  voskModel: string;
  language: string;
  autoDetectLanguage: boolean;
  insertMode: InsertMode;
  showOverlay: boolean;
  overlayMode: OverlayMode;
  overlayPosition: OverlayPosition;
  theme: 'light' | 'dark' | 'system';
  startup: boolean;
  firstRun: boolean;
  modelDownloaded: boolean;
}

export type RecordingState = 'idle' | 'recording' | 'processing' | 'downloading';

export interface InjectionResult {
  success: boolean;
  method: 'keyboard' | 'clipboard';
  error?: string;
}

export interface STTEngine {
  readonly name: STTEngineType;
  readonly isLocal: boolean;
  readonly requiresDownload: boolean;
  
  initialize(): Promise<void>;
  startRecording(): Promise<void>;
  stopRecording(): Promise<string>;
  getState(): RecordingState;
  isModelReady(): Promise<boolean>;
  downloadModel?(onProgress: (progress: number) => void): Promise<void>;
}

export interface IPCChannels {
  'settings:get': () => AppSettings;
  'settings:set': (settings: Partial<AppSettings>) => void;
  'recording:start': () => void;
  'recording:stop': () => string;
  'recording:state': (state: RecordingState) => void;
  'hotkey:triggered': () => void;
  'text:inject': (text: string) => { success: boolean; method: string };
  'window:show-settings': () => void;
  'window:show-overlay': () => void;
  'window:hide-overlay': () => void;
  'permissions:check': () => { accessibility: boolean; microphone: boolean };
  'permissions:request': () => void;
  'update:check': () => void;
  'update:available': (version: string) => void;
  'update:download-progress': (progress: number) => void;
  'update:downloaded': () => void;
  'update:install': () => void;
  'terminal:detect': () => boolean;
  'model:download-progress': (progress: number) => void;
  'model:ready': () => void;
}
