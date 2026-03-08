import { app, BrowserWindow, ipcMain, nativeTheme, globalShortcut } from 'electron';
import { join, dirname } from 'path';
import { setupTray } from './tray';
import { setupHotkey, toggleRecording, setOverlayCallbacks } from './hotkey';
import { setupIPC } from './ipc';
import { checkPermissions } from './permissions';
import { setupUpdater } from './updater';
import { setupWindowActions } from './window-actions';
import { initTranscriber, getTranscriber } from './streaming-transcriber';
import { runMigrations } from './migrations';
import { whisperEngine } from './whisper-engine';
import { DEFAULT_SETTINGS, CONFIG_VERSION } from '../shared/constants';
import type { AppSettings } from '../shared/types';

const isDebug = process.env.DEBUG === 'true' || process.argv.includes('--debug');

function getDistPath() {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'dist');
  }
  return join(app.getAppPath(), 'dist');
}

let settingsWindow: BrowserWindow | null = null;
let overlayWindow: BrowserWindow | null = null;
let store: any = null;

function getSettingsWindow() {
  return settingsWindow;
}

async function createSettingsWindow() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  const distPath = getDistPath();
  
  settingsWindow = new BrowserWindow({
    width: 800,
    height: 700,
    frame: false,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(distPath, 'main', 'preload.js'),
    },
  });

  const htmlPath = join(distPath, 'renderer', 'settings.html');
  console.log('Loading settings from:', htmlPath);
  
  try {
    await settingsWindow.loadFile(htmlPath);
    console.log('Settings window loaded successfully');
  } catch (error) {
    console.error('Failed to load settings window:', error);
  }

  if (isDebug) {
    settingsWindow.webContents.openDevTools({ mode: 'detach' });
  }

  settingsWindow.webContents.on('did-finish-load', () => {
    console.log('Settings window finished loading');
  });

  settingsWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Settings window failed to load:', errorCode, errorDescription);
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

async function createOverlayWindow() {
  console.log('createOverlayWindow called, existing:', !!overlayWindow);
  if (overlayWindow) {
    overlayWindow.show();
    return;
  }

  const distPath = getDistPath();

  overlayWindow = new BrowserWindow({
    width: 320,
    height: 80,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(distPath, 'main', 'preload.js'),
    },
  });

  const htmlPath = join(distPath, 'renderer', 'overlay.html');
  console.log('Loading overlay from:', htmlPath);

  try {
    await overlayWindow.loadFile(htmlPath);
    console.log('Overlay window loaded successfully');
  } catch (error) {
    console.error('Failed to load overlay window:', error);
  }

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });
}

function hideOverlay() {
  if (overlayWindow) {
    overlayWindow.hide();
  }
}

async function getSettings(): Promise<AppSettings> {
  if (!store) {
    const { default: Store } = await import('electron-store');
    store = new Store<AppSettings>({
      defaults: DEFAULT_SETTINGS,
    });
  }
  return store.store;
}

async function setSettings(newSettings: Partial<AppSettings>) {
  if (!store) {
    const { default: Store } = await import('electron-store');
    store = new Store<AppSettings>({
      defaults: DEFAULT_SETTINGS,
    });
  }
  
  const current = store.store;
  const updated = { ...current, ...newSettings };
  store.set(updated as any);

  if (newSettings.hotkey && newSettings.hotkey !== current.hotkey) {
    globalShortcut.unregister(current.hotkey);
    setupHotkey(newSettings.hotkey, () => {
      toggleRecording();
    });
  }

  if (newSettings.theme) {
    nativeTheme.themeSource = newSettings.theme === 'system' ? 'system' : newSettings.theme;
  }

  if (newSettings.whisperModel || newSettings.language) {
    const transcriber = getTranscriber();
    if (transcriber) {
      transcriber.setConfig({
        model: updated.whisperModel,
        language: updated.language.split('-')[0],
        threads: 4,
      });
    }
    
    if (newSettings.whisperModel && newSettings.whisperModel !== current.whisperModel) {
      whisperEngine.switchModel(updated.whisperModel);
    }
  }
}

async function main() {
  console.log('Starting Talky...');
  console.log('Debug mode:', isDebug);
  console.log('Platform:', process.platform);
  console.log('Electron version:', process.versions.electron);
  console.log('Node version:', process.versions.node);
  console.log('App path:', app.getAppPath());
  console.log('Dist path:', getDistPath());
  console.log('isPackaged:', app.isPackaged);
  
  try {
    await app.whenReady();
    console.log('App ready');
  } catch (error) {
    console.error('Failed to ready app:', error);
    process.exit(1);
  }

  let settings: AppSettings;
  try {
    settings = await getSettings();
    console.log('Settings loaded:', settings);
  } catch (error) {
    console.error('Failed to load settings:', error);
    settings = DEFAULT_SETTINGS;
  }
  
  try {
    const migratedSettings = await runMigrations(settings);
    if (migratedSettings.configVersion !== settings.configVersion) {
      console.log('Settings migrated, saving...');
      await setSettings(migratedSettings);
      settings = migratedSettings;
    }
  } catch (error) {
    console.error('Migration failed:', error);
  }
  
  nativeTheme.themeSource = settings.theme === 'system' ? 'system' : settings.theme;

  if (settings.engine === 'whisper') {
    console.log('Pre-loading whisper model...');
    whisperEngine.initialize(settings.whisperModel).then((initialized) => {
      if (initialized) {
        console.log(`Whisper engine ready (${whisperEngine.getEngineType()})`);
      } else {
        console.warn('Whisper engine not available, will download model on first use');
      }
    });
  }

  initTranscriber({
    model: settings.whisperModel,
    language: settings.language.split('-')[0],
    threads: 4,
  });

  setupIPC({
    getSettings,
    setSettings,
    createSettingsWindow,
    createOverlayWindow,
    hideOverlay,
    checkPermissions,
  });

  setupWindowActions(getSettingsWindow);

  setupHotkey(settings.hotkey, () => {
    toggleRecording();
  });

  setOverlayCallbacks(createOverlayWindow, hideOverlay);

  try {
    setupTray({
      onSettingsClick: createSettingsWindow,
      onQuitClick: () => {
        globalShortcut.unregisterAll();
        app.quit();
      },
    });
    console.log('Tray setup complete');
  } catch (error) {
    console.error('Failed to setup tray:', error);
  }

  setupUpdater();

  if (settings.firstRun) {
    console.log('First run - creating settings window');
    createSettingsWindow();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createSettingsWindow();
    }
  });

  app.on('window-all-closed', () => {
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  console.log('Talky started successfully');
}

main().catch((error) => {
  console.error('Fatal error in main:', error);
  process.exit(1);
});

export {
  getSettings,
  setSettings,
  createSettingsWindow,
  createOverlayWindow,
  hideOverlay,
};
