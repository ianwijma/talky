import { TERMINAL_IDENTIFIERS } from '../shared/constants';

let activeWindowModule: any = null;

async function getActiveWindowModule() {
  if (!activeWindowModule) {
    try {
      activeWindowModule = await import('active-win');
    } catch (error) {
      console.warn('active-win module not available:', error);
      return null;
    }
  }
  return activeWindowModule;
}

export async function detectTerminalWindow(): Promise<boolean> {
  const activeWin = await getActiveWindowModule();
  
  if (!activeWin) {
    return false;
  }

  try {
    const window = await activeWin();
    
    if (!window || !window.owner) {
      return false;
    }

    const windowName = window.owner.name.toLowerCase();
    const windowTitle = window.title?.toLowerCase() || '';

    return TERMINAL_IDENTIFIERS.some(identifier => 
      windowName.includes(identifier.toLowerCase()) ||
      windowTitle.includes(identifier.toLowerCase())
    );
  } catch (error) {
    console.error('Failed to detect active window:', error);
    return false;
  }
}

export async function getActiveWindowInfo(): Promise<{
  name: string;
  title: string;
  isTerminal: boolean;
} | null> {
  const activeWin = await getActiveWindowModule();
  
  if (!activeWin) {
    return null;
  }

  try {
    const window = await activeWin();
    
    if (!window || !window.owner) {
      return null;
    }

    const windowName = window.owner.name.toLowerCase();
    const windowTitle = window.title || '';

    return {
      name: windowName,
      title: windowTitle,
      isTerminal: TERMINAL_IDENTIFIERS.some(identifier => 
        windowName.includes(identifier.toLowerCase()) ||
        windowTitle.toLowerCase().includes(identifier.toLowerCase())
      ),
    };
  } catch (error) {
    console.error('Failed to get active window info:', error);
    return null;
  }
}
