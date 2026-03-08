import { Tray, Menu, nativeImage, NativeImage } from 'electron';
import { toggleRecording, getRecordingState } from './hotkey';

let tray: Tray | null = null;
let isRecording = false;
let trayOptions: TrayOptions | null = null;

interface TrayOptions {
  onSettingsClick: () => void;
  onQuitClick: () => void;
}

const TRAY_ICON_SVG = `
<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="8" cy="6" r="4" fill="currentColor"/>
  <path d="M3 10C3 10 3 14 8 14C13 14 13 10 13 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>
  <line x1="8" y1="14" x2="8" y2="15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>
`;

function createTrayIcon(): NativeImage {
  const svgBuffer = Buffer.from(TRAY_ICON_SVG.trim());
  let icon = nativeImage.createFromBuffer(svgBuffer);
  
  if (icon.isEmpty()) {
    icon = nativeImage.createEmpty();
  }
  
  if (process.platform === 'darwin') {
    icon = icon.resize({ width: 16, height: 16 });
    icon.setTemplateImage(true);
  }
  
  return icon;
}

export function setupTray(options: TrayOptions) {
  trayOptions = options;
  const icon = createTrayIcon();
  
  tray = new Tray(icon);
  
  updateTrayMenu(options);

  tray.setToolTip('Talky - Speech to Text');
}

export function updateTrayMenu(options: TrayOptions) {
  if (!tray) return;

  const contextMenu = Menu.buildFromTemplate([
    {
      label: isRecording ? '⏹ Stop Recording' : '🎙 Start Recording',
      click: () => {
        toggleRecording();
      },
    },
    { type: 'separator' },
    {
      label: isRecording ? 'Recording...' : 'Ready',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: '🔒 100% Local',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: 'Settings',
      click: options.onSettingsClick,
    },
    { type: 'separator' },
    {
      label: 'Quit Talky',
      click: options.onQuitClick,
    },
  ]);

  tray.setContextMenu(contextMenu);
}

export function setRecordingState(recording: boolean) {
  isRecording = recording;
  if (tray) {
    tray.setToolTip(isRecording ? 'Talky - Recording...' : 'Talky - Ready');
    if (trayOptions) {
      updateTrayMenu(trayOptions);
    }
  }
}

export function destroyTray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}
