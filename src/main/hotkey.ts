import { globalShortcut } from 'electron';
import { setRecordingState } from './tray';
import { broadcast } from './ipc';
import { injectText } from './text-injection';
import { getTranscriber } from './streaming-transcriber';
import type { RecordingState } from '../shared/types';

let recordingState: RecordingState = 'idle';
let hotkeyCallback: (() => void) | null = null;
let showOverlay: (() => void) | null = null;
let hideOverlay: (() => void) | null = null;

export function setupHotkey(accelerator: string, callback: () => void) {
  hotkeyCallback = callback;
  
  try {
    const success = globalShortcut.register(accelerator, () => {
      if (hotkeyCallback) {
        hotkeyCallback();
      }
    });

    if (!success) {
      console.error(`Failed to register hotkey: ${accelerator}`);
    }

    return success;
  } catch (error) {
    console.error('Failed to setup hotkey:', error);
    return false;
  }
}

export function setOverlayCallbacks(show: () => void, hide: () => void) {
  showOverlay = show;
  hideOverlay = hide;
}

export function toggleRecording() {
  if (recordingState === 'idle') {
    startRecording();
  } else if (recordingState === 'recording') {
    stopRecording();
  }
}

export function startRecording() {
  console.log('startRecording called');
  const transcriber = getTranscriber();
  if (!transcriber) {
    console.error('Transcriber not initialized');
    return;
  }
  
  recordingState = 'recording';
  setRecordingState(true);
  broadcast('recording:state', 'recording');
  broadcast('recording:start', null);
  transcriber.startRecording();
  console.log('Transcriber started, showing overlay...');
  
  if (showOverlay) {
    showOverlay();
  } else {
    console.error('showOverlay callback not set!');
  }
}

export async function stopRecording(): Promise<string> {
  console.log('stopRecording called');
  const transcriber = getTranscriber();
  if (!transcriber) {
    console.error('Transcriber not initialized');
    recordingState = 'idle';
    setRecordingState(false);
    broadcast('recording:state', 'idle');
    if (hideOverlay) {
      hideOverlay();
    }
    return '';
  }
  
  recordingState = 'processing';
  broadcast('recording:state', 'processing');
  broadcast('recording:stop', null);
  console.log('Processing audio...');
  
  try {
    const text = await transcriber.stopRecording();
    console.log('Transcription result:', text);
    
    if (hideOverlay) {
      setTimeout(() => {
        hideOverlay?.();
      }, 500);
    }
    
    if (text) {
      console.log('Injecting text:', text);
      await injectText(text);
    }
    
    return text;
  } catch (error) {
    console.error('Error during stop recording:', error);
    if (hideOverlay) {
      hideOverlay();
    }
    return '';
  } finally {
    recordingState = 'idle';
    setRecordingState(false);
    broadcast('recording:state', 'idle');
  }
}

export function getRecordingState(): RecordingState {
  return recordingState;
}

export function updateHotkey(newAccelerator: string): boolean {
  try {
    const isRegistered = globalShortcut.isRegistered(newAccelerator);
    if (isRegistered) {
      return false;
    }
    
    if (hotkeyCallback) {
      globalShortcut.unregisterAll();
      return setupHotkey(newAccelerator, hotkeyCallback);
    }
    
    return false;
  } catch (error) {
    console.error('Failed to update hotkey:', error);
    return false;
  }
}
