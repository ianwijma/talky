import { ipcMain, IpcMainInvokeEvent, BrowserWindow } from 'electron';
import type { IPCChannels, AppSettings, RecordingState, WhisperModelSize } from '../shared/types';
import { modelManager } from './model-manager';
import { getTranscriber } from './streaming-transcriber';
import { whisperEngine } from './whisper-engine';
import { startRecording, stopRecording, toggleRecording } from './hotkey';

interface IPCHandlers {
  getSettings: () => Promise<AppSettings>;
  setSettings: (settings: Partial<AppSettings>) => Promise<void>;
  createSettingsWindow: () => void;
  createOverlayWindow: () => void;
  hideOverlay: () => void;
  checkPermissions: () => Promise<{ accessibility: boolean; microphone: boolean }>;
}

let handlers: IPCHandlers;

export function setupIPC(ipcHandlers: IPCHandlers) {
  handlers = ipcHandlers;

  ipcMain.handle('settings:get', async () => {
    return handlers.getSettings();
  });

  ipcMain.handle('settings:set', async (_event: IpcMainInvokeEvent, settings: Partial<AppSettings>) => {
    return handlers.setSettings(settings);
  });

  ipcMain.handle('window:show-settings', async () => {
    handlers.createSettingsWindow();
  });

  ipcMain.handle('window:show-overlay', async () => {
    handlers.createOverlayWindow();
  });

  ipcMain.handle('window:hide-overlay', async () => {
    handlers.hideOverlay();
  });

  ipcMain.handle('permissions:check', async () => {
    return handlers.checkPermissions();
  });

  ipcMain.handle('permissions:request', async () => {
    return handlers.checkPermissions();
  });

  ipcMain.handle('recording:start', async () => {
    startRecording();
  });

  ipcMain.handle('recording:stop', async () => {
    return stopRecording();
  });

  ipcMain.handle('recording:toggle', async () => {
    toggleRecording();
  });

  ipcMain.handle('audio:chunk', async (_event: IpcMainInvokeEvent, samples: number[]) => {
    const transcriber = getTranscriber();
    if (transcriber) {
      transcriber.addAudioChunk(new Float32Array(samples));
    } else {
      console.error('audio:chunk called but no transcriber!');
    }
  });

  ipcMain.handle('model:download', async (_event: IpcMainInvokeEvent, size: string) => {
    return modelManager.downloadModel(size as WhisperModelSize, (progress) => {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(window => {
        window.webContents.send(`model:download-progress:${size}`, progress);
      });
    });
  });

  ipcMain.handle('model:is-downloaded', async (_event: IpcMainInvokeEvent, size: string) => {
    return modelManager.isModelDownloaded(size as WhisperModelSize);
  });

  ipcMain.handle('model:info', async (_event: IpcMainInvokeEvent, size: string) => {
    return modelManager.getModelInfo(size as WhisperModelSize);
  });

  ipcMain.handle('model:list-downloaded', async () => {
    return modelManager.listDownloadedModels();
  });

  ipcMain.handle('model:storage-usage', async () => {
    return modelManager.getStorageUsage();
  });
  
  ipcMain.handle('engine:type', async () => {
    return whisperEngine.getEngineType();
  });
  
  ipcMain.handle('engine:ready', async () => {
    return whisperEngine.isReady();
  });
  
  ipcMain.handle('engine:current-model', async () => {
    return whisperEngine.getCurrentModel();
  });
}

export function sendToOverlay(channel: string, data: any) {
  const windows = BrowserWindow.getAllWindows();
  const overlay = windows.find((w) => w.getTitle() === 'overlay');
  if (overlay) {
    overlay.webContents.send(channel, data);
  }
}

export function broadcast(channel: string, data: any) {
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send(channel, data);
  });
}
