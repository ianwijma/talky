import type { WhisperModelSize } from '../shared/types';

interface TranscriptionOptions {
  language?: string;
  onProgress?: (progress: number) => void;
  onSegment?: (text: string) => void;
}

interface TranscriptionResult {
  text: string;
  segments: Array<{ start: number; end: number; text: string }>;
}

class WhisperNative {
  isAvailable(): boolean {
    return false;
  }
  
  isModelLoaded(): boolean {
    return false;
  }
  
  getCurrentModel(): WhisperModelSize | null {
    return null;
  }
  
  async loadModel(_size: WhisperModelSize): Promise<boolean> {
    return false;
  }
  
  unloadModel(): void {}
  
  async transcribe(_buffer: Buffer, _fileName: string, _options?: TranscriptionOptions): Promise<TranscriptionResult> {
    throw new Error('Native whisper not available');
  }
}

export const whisperNative = new WhisperNative();
export type { TranscriptionOptions, TranscriptionResult };
