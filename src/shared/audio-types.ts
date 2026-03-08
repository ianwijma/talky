export interface AudioConfig {
  sampleRate: number;
  channels: number;
  bitDepth: number;
}

export interface AudioChunk {
  data: ArrayBuffer;
  timestamp: number;
}

export interface TranscriptionResult {
  text: string;
  isFinal: boolean;
  confidence?: number;
}

export interface AudioBuffer {
  channelData: Float32Array[];
  sampleRate: number;
  duration: number;
}

export const AUDIO_CONFIG: AudioConfig = {
  sampleRate: 16000,
  channels: 1,
  bitDepth: 16,
};

export const WHISPER_AUDIO_CONFIG: AudioConfig = {
  sampleRate: 16000,
  channels: 1,
  bitDepth: 16,
};

export function createWavHeader(dataLength: number, config: AudioConfig): ArrayBuffer {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, config.channels, true);
  view.setUint32(24, config.sampleRate, true);
  view.setUint32(28, config.sampleRate * config.channels * (config.bitDepth / 8), true);
  view.setUint16(32, config.channels * (config.bitDepth / 8), true);
  view.setUint16(34, config.bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);
  
  return buffer;
}

export function float32ToWav(samples: Float32Array, config: AudioConfig): ArrayBuffer {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
  }
  
  const header = createWavHeader(buffer.byteLength, config);
  const result = new Uint8Array(header.byteLength + buffer.byteLength);
  result.set(new Uint8Array(header), 0);
  result.set(new Uint8Array(buffer), header.byteLength);
  
  return result.buffer;
}
