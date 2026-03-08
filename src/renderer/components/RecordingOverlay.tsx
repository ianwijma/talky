import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Mic, Square, Loader, AlertCircle, Download } from 'lucide-react';
import type { RecordingState } from '../../shared/types';
import { useAudioCapture } from '../hooks/useAudioCapture';

interface DownloadProgressState {
  percent: number;
  attempt: number;
  maxRetries: number;
}

export function RecordingOverlay() {
  const [state, setState] = useState<RecordingState>('recording');
  const [hotkey, setHotkey] = useState('Ctrl+Shift+Space');
  const [partialText, setPartialText] = useState('');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgressState | null>(null);
  const [showTranscriptionProgress, setShowTranscriptionProgress] = useState(false);
  const [transcriptionProgress, setTranscriptionProgress] = useState(0);
  const { isRecording, audioLevel, startCapture, stopCapture, requestPermission } = useAudioCapture();
  const hasStartedCapture = useRef(false);

  useEffect(() => {
    loadSettings();
    
    window.talky.recording.onStateChange(handleStateChange);
    window.talky.transcription.onPartial(handlePartialTranscription);
    window.talky.transcription.onFinal(handleFinalTranscription);
    window.talky.transcription.onError(handleTranscriptionError);
    window.talky.transcription.onShowProgress(handleShowProgress);
    window.talky.transcription.onProgress(handleTranscriptionProgress);
    window.talky.model.onDownloadProgress(handleDownloadProgress);
    
    startRecording();
    
    return () => {
      window.talky.recording.removeStateListener();
      window.talky.transcription.removeListeners();
      window.talky.model.removeDownloadProgressListener();
      if (hasStartedCapture.current) {
        stopCapture();
      }
    };
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await window.talky.settings.get();
      setHotkey(settings.hotkey.replace('CommandOrControl', 'Ctrl').replace(/\+/g, ' + '));
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const startRecording = useCallback(async () => {
    setPermissionError(null);
    
    const hasPermission = await requestPermission();
    if (!hasPermission) {
      setPermissionError('Microphone access denied');
      return;
    }
    
    await startCapture();
    hasStartedCapture.current = true;
  }, [requestPermission, startCapture]);

  const handleStateChange = useCallback((newState: RecordingState) => {
    setState(newState);
    
    if (newState === 'downloading') {
      if (hasStartedCapture.current) {
        stopCapture();
        hasStartedCapture.current = false;
      }
    } else if (newState === 'processing') {
      setDownloadProgress(null);
      setShowTranscriptionProgress(false);
      setTranscriptionProgress(0);
      if (hasStartedCapture.current) {
        stopCapture();
        hasStartedCapture.current = false;
      }
    } else if (newState === 'idle') {
      setPartialText('');
      setPermissionError(null);
      setDownloadProgress(null);
      setShowTranscriptionProgress(false);
      setTranscriptionProgress(0);
      window.talky.window.hideOverlay();
    }
  }, [stopCapture]);

  const handlePartialTranscription = useCallback((text: string) => {
    setPartialText(text);
  }, []);

  const handleFinalTranscription = useCallback((_text: string) => {
    setPartialText('');
  }, []);

  const handleTranscriptionError = useCallback((error: string) => {
    console.error('Transcription error:', error);
  }, []);

  const handleShowProgress = useCallback((show: boolean) => {
    setShowTranscriptionProgress(show);
  }, []);

  const handleTranscriptionProgress = useCallback((progress: number) => {
    setTranscriptionProgress(progress);
  }, []);

  const handleDownloadProgress = useCallback((progress: any) => {
    setDownloadProgress({
      percent: progress.percent,
      attempt: progress.attempt,
      maxRetries: progress.maxRetries,
    });
  }, []);

  const handleStop = async () => {
    if (hasStartedCapture.current) {
      stopCapture();
      hasStartedCapture.current = false;
    }
    await window.talky.recording.stop();
  };

  if (state === 'idle') {
    return null;
  }

  const audioLevelPercent = Math.min(audioLevel * 100, 100);

  return (
    <div className="flex flex-col items-center gap-2 px-4 py-2 bg-gray-900/95 backdrop-blur-sm rounded-2xl text-white shadow-lg border border-gray-700/50 min-w-[200px]">
      <div className="flex items-center gap-3 w-full">
        {permissionError ? (
          <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0" />
        ) : state === 'downloading' ? (
          <Download className="w-5 h-5 text-primary-400 animate-bounce flex-shrink-0" />
        ) : state === 'recording' ? (
          <Mic className="w-5 h-5 text-red-500 animate-pulse flex-shrink-0" />
        ) : (
          <Loader className="w-5 h-5 text-primary-400 animate-spin flex-shrink-0" />
        )}
        
        <span className="text-sm font-medium flex-1">
          {permissionError 
            ? permissionError 
            : state === 'downloading' 
              ? `Downloading model... ${downloadProgress?.percent || 0}%`
              : state === 'recording' 
                ? 'Recording...' 
                : 'Processing...'}
        </span>
        
        {state === 'recording' && !permissionError && (
          <>
            <button
              onClick={handleStop}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors flex-shrink-0"
              title="Stop recording"
            >
              <Square className="w-4 h-4" />
            </button>
            
            <kbd className="text-xs bg-gray-700/50 px-2 py-0.5 rounded border border-gray-600 flex-shrink-0">
              {hotkey}
            </kbd>
          </>
        )}
      </div>
      
      {state === 'downloading' && downloadProgress && (
        <div className="w-full">
          <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-500 transition-all duration-150"
              style={{ width: `${downloadProgress.percent}%` }}
            />
          </div>
          {downloadProgress.attempt > 1 && (
            <div className="text-xs text-gray-400 mt-1 text-center">
              Attempt {downloadProgress.attempt} of {downloadProgress.maxRetries}
            </div>
          )}
        </div>
      )}
      
      {state === 'processing' && showTranscriptionProgress && (
        <div className="w-full">
          <div className="h-1 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-500 transition-all duration-150"
              style={{ width: `${transcriptionProgress}%` }}
            />
          </div>
          <div className="text-xs text-gray-400 mt-1 text-center">
            Transcribing... {transcriptionProgress}%
          </div>
        </div>
      )}
      
      {state === 'recording' && !permissionError && (
        <div className="w-full h-1 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-red-500 transition-all duration-75"
            style={{ width: `${audioLevelPercent}%` }}
          />
        </div>
      )}
      
      {partialText && (
        <div className="text-sm text-gray-300 max-w-full truncate">
          {partialText}
        </div>
      )}
    </div>
  );
}
