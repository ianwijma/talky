import type { AppSettings, RecordingState, WhisperModelSize } from '../shared/types';

interface ModelInfo {
  name: string;
  size: WhisperModelSize;
  path: string;
  fileSizeMB: number;
  exists: boolean;
}

interface DownloadProgress {
  bytesDownloaded: number;
  totalBytes: number;
  percent: number;
}

interface ExtendedDownloadProgress extends DownloadProgress {
  model: string;
  attempt: number;
  maxRetries: number;
}

export interface TalkyAPI {
  settings: {
    get: () => Promise<AppSettings>;
    set: (settings: Partial<AppSettings>) => Promise<void>;
  };
  recording: {
    start: () => Promise<void>;
    stop: () => Promise<string>;
    onStateChange: (callback: (state: RecordingState) => void) => void;
    removeStateListener: () => void;
  };
  audio: {
    sendChunk: (samples: number[]) => Promise<void>;
  };
  transcription: {
    onPartial: (callback: (text: string) => void) => void;
    onFinal: (callback: (text: string) => void) => void;
    onError: (callback: (error: string) => void) => void;
    onShowProgress: (callback: (show: boolean) => void) => void;
    onProgress: (callback: (progress: number) => void) => void;
    removeListeners: () => void;
  };
  model: {
    download: (size: string, onProgress: (progress: DownloadProgress) => void) => Promise<{ success: boolean; error?: string }>;
    isDownloaded: (size: string) => Promise<boolean>;
    getInfo: (size: string) => Promise<ModelInfo | null>;
    listDownloaded: () => Promise<ModelInfo[]>;
    getStorageUsage: () => Promise<{ totalMB: number; models: ModelInfo[] }>;
    onDownloadProgress: (callback: (progress: ExtendedDownloadProgress) => void) => void;
    removeDownloadProgressListener: () => void;
  };
  engine: {
    getType: () => Promise<string>;
    isReady: () => Promise<boolean>;
    getCurrentModel: () => Promise<string | null>;
  };
  window: {
    showSettings: () => Promise<void>;
    showOverlay: () => Promise<void>;
    hideOverlay: () => Promise<void>;
    minimize: () => Promise<void>;
    maximize: () => Promise<void>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
  };
  permissions: {
    check: () => Promise<{ accessibility: boolean; microphone: boolean }>;
    request: () => Promise<void>;
  };
  update: {
    check: () => Promise<boolean>;
    download: () => Promise<void>;
    install: () => Promise<void>;
    onAvailable: (callback: (version: string) => void) => void;
    onProgress: (callback: (progress: number) => void) => void;
    onDownloaded: (callback: () => void) => void;
  };
  platform: NodeJS.Platform;
}

declare global {
  interface Window {
    talky: TalkyAPI;
  }
}

export {};
