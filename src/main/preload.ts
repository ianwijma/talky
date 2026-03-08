import { contextBridge, ipcRenderer } from 'electron';
import type { AppSettings, RecordingState } from '../shared/types';
import type { DownloadProgress } from './model-manager';

const api = {
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
    set: (settings: Partial<AppSettings>): Promise<void> => 
      ipcRenderer.invoke('settings:set', settings),
  },
  
  recording: {
    start: (): Promise<void> => ipcRenderer.invoke('recording:start'),
    stop: (): Promise<string> => ipcRenderer.invoke('recording:stop'),
    onStateChange: (callback: (state: RecordingState) => void) => {
      ipcRenderer.on('recording:state', (_event, state) => callback(state));
    },
    removeStateListener: () => {
      ipcRenderer.removeAllListeners('recording:state');
    },
  },
  
  audio: {
    sendChunk: (samples: number[]): Promise<void> => {
      console.log(`Sending audio chunk: ${samples.length} samples`);
      return ipcRenderer.invoke('audio:chunk', samples);
    },
  },
  
  transcription: {
    onPartial: (callback: (text: string) => void) => {
      ipcRenderer.on('transcription:partial', (_event, text) => callback(text));
    },
    onFinal: (callback: (text: string) => void) => {
      ipcRenderer.on('transcription:final', (_event, text) => callback(text));
    },
    onError: (callback: (error: string) => void) => {
      ipcRenderer.on('transcription:error', (_event, error) => callback(error));
    },
    onShowProgress: (callback: (show: boolean) => void) => {
      ipcRenderer.on('transcription:show-progress', (_event, show) => callback(show));
    },
    onProgress: (callback: (progress: number) => void) => {
      ipcRenderer.on('transcription:progress', (_event, progress) => callback(progress));
    },
    removeListeners: () => {
      ipcRenderer.removeAllListeners('transcription:partial');
      ipcRenderer.removeAllListeners('transcription:final');
      ipcRenderer.removeAllListeners('transcription:error');
      ipcRenderer.removeAllListeners('transcription:show-progress');
      ipcRenderer.removeAllListeners('transcription:progress');
    },
  },
  
  model: {
    download: (size: string, onProgress: (progress: DownloadProgress) => void): Promise<{ success: boolean; error?: string }> => {
      const channel = `model:download-progress:${size}`;
      ipcRenderer.on(channel, (_event, progress) => onProgress(progress));
      return ipcRenderer.invoke('model:download', size).finally(() => {
        ipcRenderer.removeAllListeners(channel);
      });
    },
    isDownloaded: (size: string): Promise<boolean> => ipcRenderer.invoke('model:is-downloaded', size),
    getInfo: (size: string): Promise<any> => ipcRenderer.invoke('model:info', size),
    listDownloaded: (): Promise<any[]> => ipcRenderer.invoke('model:list-downloaded'),
    getStorageUsage: (): Promise<{ totalMB: number; models: any[] }> => 
      ipcRenderer.invoke('model:storage-usage'),
    onDownloadProgress: (callback: (progress: any) => void) => {
      ipcRenderer.on('model:download-progress', (_event, progress) => callback(progress));
    },
    removeDownloadProgressListener: () => {
      ipcRenderer.removeAllListeners('model:download-progress');
    },
  },
  
  engine: {
    getType: (): Promise<string> => ipcRenderer.invoke('engine:type'),
    isReady: (): Promise<boolean> => ipcRenderer.invoke('engine:ready'),
    getCurrentModel: (): Promise<string | null> => ipcRenderer.invoke('engine:current-model'),
  },
  
  window: {
    showSettings: (): Promise<void> => ipcRenderer.invoke('window:show-settings'),
    showOverlay: (): Promise<void> => ipcRenderer.invoke('window:show-overlay'),
    hideOverlay: (): Promise<void> => ipcRenderer.invoke('window:hide-overlay'),
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    maximize: (): Promise<void> => ipcRenderer.invoke('window:maximize'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close'),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:isMaximized'),
  },
  
  permissions: {
    check: (): Promise<{ accessibility: boolean; microphone: boolean }> => 
      ipcRenderer.invoke('permissions:check'),
    request: (): Promise<void> => ipcRenderer.invoke('permissions:request'),
  },
  
  update: {
    check: (): Promise<boolean> => ipcRenderer.invoke('update:check'),
    download: (): Promise<void> => ipcRenderer.invoke('update:download'),
    install: (): Promise<void> => ipcRenderer.invoke('update:install'),
    onAvailable: (callback: (version: string) => void) => {
      ipcRenderer.on('update:available', (_event, version) => callback(version));
    },
    onProgress: (callback: (progress: number) => void) => {
      ipcRenderer.on('update:download-progress', (_event, progress) => callback(progress));
    },
    onDownloaded: (callback: () => void) => {
      ipcRenderer.on('update:downloaded', () => callback());
    },
  },
  
  platform: process.platform,
};

contextBridge.exposeInMainWorld('talky', api);

export type TalkyAPI = typeof api;
