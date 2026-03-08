import { autoUpdater } from 'electron-updater';
import { Notification } from 'electron';

export function setupUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...');
  });

  autoUpdater.on('update-available', (info) => {
    console.log('Update available:', info.version);
    
    new Notification({
      title: 'Update Available',
      body: `Version ${info.version} is available. Click to download.`,
    }).show();
  });

  autoUpdater.on('update-not-available', () => {
    console.log('No updates available.');
  });

  autoUpdater.on('download-progress', (progressInfo) => {
    console.log(`Download progress: ${progressInfo.percent}%`);
  });

  autoUpdater.on('update-downloaded', () => {
    console.log('Update downloaded');
    
    new Notification({
      title: 'Update Ready',
      body: 'Restart Talky to install the update.',
    }).show();
  });

  autoUpdater.on('error', (error) => {
    console.error('Update error:', error);
  });

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(console.error);
  }, 5000);
}

export async function checkForUpdates(): Promise<boolean> {
  try {
    const result = await autoUpdater.checkForUpdates();
    return result?.updateInfo != null;
  } catch (error) {
    console.error('Failed to check for updates:', error);
    return false;
  }
}

export async function downloadUpdate(): Promise<void> {
  try {
    await autoUpdater.downloadUpdate();
  } catch (error) {
    console.error('Failed to download update:', error);
    throw error;
  }
}

export function installUpdate(): void {
  autoUpdater.quitAndInstall();
}
