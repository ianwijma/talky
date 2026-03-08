import { useState, useCallback, useRef, useEffect } from 'react';
import { AUDIO_CONFIG } from '../../shared/audio-types';

interface AudioCaptureState {
  isRecording: boolean;
  isSupported: boolean;
  error: string | null;
  audioLevel: number;
}

interface UseAudioCaptureResult {
  isRecording: boolean;
  isSupported: boolean;
  error: string | null;
  audioLevel: number;
  startCapture: () => Promise<void>;
  stopCapture: () => Float32Array | null;
  requestPermission: () => Promise<boolean>;
}

export function useAudioCapture(): UseAudioCaptureResult {
  const [state, setState] = useState<AudioCaptureState>({
    isRecording: false,
    isSupported: typeof navigator !== 'undefined' && 'mediaDevices' in navigator,
    error: null,
    audioLevel: 0,
  });
  
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  
  const updateAudioLevel = useCallback(() => {
    if (!analyserRef.current) return;
    
    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);
    
    const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    const normalizedLevel = Math.min(average / 128, 1);
    
    setState(prev => ({ ...prev, audioLevel: normalizedLevel }));
    
    if (state.isRecording) {
      animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
    }
  }, [state.isRecording]);
  
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (error) {
      console.error('Microphone permission denied:', error);
      return false;
    }
  }, []);
  
  const startCapture = useCallback(async () => {
    if (state.isRecording) return;
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: AUDIO_CONFIG.sampleRate,
          channelCount: AUDIO_CONFIG.channels,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      
      mediaStreamRef.current = stream;
      
      const audioContext = new AudioContext({ sampleRate: AUDIO_CONFIG.sampleRate });
      audioContextRef.current = audioContext;
      
      const source = audioContext.createMediaStreamSource(stream);
      
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      source.connect(analyser);
      
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      
      processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0);
        const samples = new Float32Array(inputData);
        chunksRef.current.push(samples);
        
        window.talky.audio?.sendChunk(Array.from(samples));
      };
      
      source.connect(processor);
      processor.connect(audioContext.destination);
      
      chunksRef.current = [];
      
      setState({
        isRecording: true,
        isSupported: true,
        error: null,
        audioLevel: 0,
      });
      
      animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
      
    } catch (error) {
      console.error('Failed to start audio capture:', error);
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to access microphone',
      }));
    }
  }, [state.isRecording, updateAudioLevel]);
  
  const stopCapture = useCallback((): Float32Array | null => {
    if (!state.isRecording) return null;
    
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    
    const totalSamples = chunksRef.current.reduce((sum, chunk) => sum + chunk.length, 0);
    const merged = new Float32Array(totalSamples);
    let offset = 0;
    
    for (const chunk of chunksRef.current) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    
    chunksRef.current = [];
    
    setState(prev => ({
      ...prev,
      isRecording: false,
      audioLevel: 0,
    }));
    
    return merged.length > 0 ? merged : null;
  }, [state.isRecording]);
  
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      
      if (processorRef.current) {
        processorRef.current.disconnect();
      }
      
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);
  
  return {
    isRecording: state.isRecording,
    isSupported: state.isSupported,
    error: state.error,
    audioLevel: state.audioLevel,
    startCapture,
    stopCapture,
    requestPermission,
  };
}
