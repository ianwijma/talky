import type { STTEngine, RecordingState, STTEngineType } from '../shared/types';

export interface STTEngineConstructor {
  new (config?: any): STTEngine;
}

export const engines: Record<STTEngineType, STTEngineConstructor> = {} as any;

export function registerEngine(type: STTEngineType, constructor: STTEngineConstructor) {
  engines[type] = constructor;
}

export function getEngine(type: STTEngineType, config?: any): STTEngine | null {
  const EngineConstructor = engines[type];
  if (!EngineConstructor) {
    console.error(`Unknown engine type: ${type}`);
    return null;
  }
  return new EngineConstructor(config);
}

export function isEngineLocal(type: STTEngineType): boolean {
  return type === 'whisper' || type === 'vosk';
}
