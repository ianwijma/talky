import { ipcMain, BrowserWindow } from 'electron';

export function setupWindowActions(getSettingsWindow: () => BrowserWindow | null) {
  ipcMain.handle('window:minimize', () => {
    const win = getSettingsWindow();
    if (win) {
      win.minimize();
    }
  });

  ipcMain.handle('window:maximize', () => {
    const win = getSettingsWindow();
    if (win) {
      if (win.isMaximized()) {
        win.unmaximize();
      } else {
        win.maximize();
      }
    }
  });

  ipcMain.handle('window:close', () => {
    const win = getSettingsWindow();
    if (win) {
      win.close();
    }
  });

  ipcMain.handle('window:isMaximized', () => {
    const win = getSettingsWindow();
    return win ? win.isMaximized() : false;
  });
}
