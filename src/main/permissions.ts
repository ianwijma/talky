import { systemPreferences } from 'electron';

export async function checkPermissions(): Promise<{ accessibility: boolean; microphone: boolean }> {
  const result = {
    accessibility: true,
    microphone: true,
  };

  if (process.platform === 'darwin') {
    try {
      result.accessibility = systemPreferences.isTrustedAccessibilityClient(true);
    } catch {
      result.accessibility = false;
    }

    try {
      const status = systemPreferences.getMediaAccessStatus('microphone');
      result.microphone = status === 'granted';
    } catch {
      result.microphone = false;
    }
  }

  return result;
}

export async function requestMicrophonePermission(): Promise<boolean> {
  if (process.platform === 'darwin') {
    try {
      const granted = await systemPreferences.askForMediaAccess('microphone');
      return granted;
    } catch (error) {
      console.error('Failed to request microphone permission:', error);
      return false;
    }
  }
  
  return true;
}

export function openAccessibilityPreferences() {
  if (process.platform === 'darwin') {
    const { shell } = require('electron');
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
  }
}

export function openMicrophonePreferences() {
  if (process.platform === 'darwin') {
    const { shell } = require('electron');
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
  }
}
