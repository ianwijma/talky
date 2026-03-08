import { clipboard, Notification } from 'electron';
import { join } from 'path';
import type { InjectionResult } from '../shared/types';

let robotjs: any = null;
let robotjsAttempted = false;

async function getRobotjs() {
  if (robotjsAttempted) {
    return robotjs;
  }
  
  robotjsAttempted = true;
  
  try {
    robotjs = require('robotjs');
    console.log('robotjs loaded successfully');
    return robotjs;
  } catch (error) {
    console.warn('robotjs not available:', error instanceof Error ? error.message : error);
    return null;
  }
}

export async function injectText(text: string): Promise<InjectionResult> {
  if (!text || text.trim().length === 0) {
    return { success: false, method: 'keyboard', error: 'No text to inject' };
  }

  const robot = await getRobotjs();

  if (robot) {
    try {
      robot.typeString(text);
      console.log('Text injected via robotjs');
      return { success: true, method: 'keyboard' };
    } catch (error) {
      console.error('Failed to type text with robotjs:', error);
    }
  }

  return fallbackToClipboard(text, robot ? 'robotjs failed' : 'robotjs not available');
}

function fallbackToClipboard(text: string, reason: string): InjectionResult {
  try {
    clipboard.writeText(text);

    new Notification({
      title: 'Text copied to clipboard',
      body: 'Press Ctrl+V to paste your transcription',
    }).show();

    console.log('Text copied to clipboard (fallback)');
    return { 
      success: false, 
      method: 'clipboard', 
      error: `Keyboard injection failed: ${reason}. Text copied to clipboard.` 
    };
  } catch (error) {
    console.error('Failed to copy to clipboard:', error);
    return { 
      success: false, 
      method: 'clipboard', 
      error: 'Failed to inject or copy text' 
    };
  }
}

export async function injectKeyPress(key: string): Promise<boolean> {
  const robot = await getRobotjs();
  
  if (!robot) {
    return false;
  }

  try {
    robot.keyTap(key);
    return true;
  } catch (error) {
    console.error('Failed to press key:', error);
    return false;
  }
}

export async function injectKeyCombo(...keys: string[]): Promise<boolean> {
  const robot = await getRobotjs();
  
  if (!robot) {
    return false;
  }

  try {
    robot.keyToggle(keys[0], 'down');
    for (let i = 1; i < keys.length; i++) {
      robot.keyTap(keys[i]);
    }
    robot.keyToggle(keys[0], 'up');
    return true;
  } catch (error) {
    console.error('Failed to press key combo:', error);
    return false;
  }
}