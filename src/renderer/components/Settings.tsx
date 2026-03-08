import React, { useState, useEffect } from 'react';
import { Mic, Square, Shield, AlertTriangle, ChevronDown, Check, Download, Loader } from 'lucide-react';
import type { AppSettings, STTEngineType, OverlayMode, WhisperModelSize } from '../../shared/types';
import { WHISPER_MODELS, SUPPORTED_LANGUAGES } from '../../shared/constants';
import { TitleBar } from './TitleBar';

interface SettingsProps {
  initialSettings: AppSettings;
}

interface DownloadOverlayProps {
  model: WhisperModelSize;
  progress: number;
  onComplete: () => void;
  onError: (error: string) => void;
}

function DownloadOverlay({ model, progress, onComplete, onError }: DownloadOverlayProps) {
  const modelInfo = WHISPER_MODELS.find(m => m.size === model);
  
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-gray-800 rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <Download className="w-6 h-6 text-primary-400" />
          <h3 className="text-lg font-semibold">Downloading Model</h3>
        </div>
        
        <p className="text-gray-400 mb-4">
          {modelInfo?.displayName || model} (~{modelInfo?.fileSizeMB || 0} MB)
        </p>
        
        <div className="mb-4">
          <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-500 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between text-sm text-gray-400 mt-2">
            <span>Downloading...</span>
            <span>{progress}%</span>
          </div>
        </div>
        
        <p className="text-xs text-gray-500">
          Please wait, this may take a few minutes. The window will close automatically when complete.
        </p>
      </div>
    </div>
  );
}

export function Settings({ initialSettings }: SettingsProps) {
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [permissions, setPermissions] = useState({ accessibility: true, microphone: true });
  const [downloadModel, setDownloadModel] = useState<WhisperModelSize | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);

  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    if (window.talky.platform === 'darwin') {
      const result = await window.talky.permissions.check();
      setPermissions(result);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await window.talky.settings.set(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleWhisperModelChange = async (newModel: WhisperModelSize) => {
    if (newModel === settings.whisperModel) return;
    
    const isDownloaded = await window.talky.model.isDownloaded(newModel);
    
    if (isDownloaded) {
      updateSetting('whisperModel', newModel);
      return;
    }
    
    setDownloadModel(newModel);
    setDownloadProgress(0);
    
    try {
      const result = await window.talky.model.download(newModel, (progress) => {
        setDownloadProgress(progress.percent);
      });
      
      if (result.success) {
        updateSetting('whisperModel', newModel);
        setDownloadModel(null);
      } else {
        console.error('Download failed:', result.error);
        setDownloadModel(null);
      }
    } catch (error) {
      console.error('Download error:', error);
      setDownloadModel(null);
    }
  };

  const selectedWhisperModel = WHISPER_MODELS.find(m => m.size === settings.whisperModel);

  return (
    <div className="app-layout">
      {downloadModel && (
        <DownloadOverlay
          model={downloadModel}
          progress={downloadProgress}
          onComplete={() => setDownloadModel(null)}
          onError={(error) => {
            console.error('Download error:', error);
            setDownloadModel(null);
          }}
        />
      )}
      
      <TitleBar title="Talky - Settings" />
      <div className="app-content p-6">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-bold mb-6">Settings</h1>

          {window.talky.platform === 'darwin' && (!permissions.accessibility || !permissions.microphone) && (
            <div className="mb-6 p-4 bg-amber-500/20 border border-amber-500 rounded-lg">
              <div className="flex items-center gap-2 text-amber-400 font-medium mb-2">
                <AlertTriangle className="w-5 h-5" />
                Permissions Required
              </div>
              <p className="text-amber-300/80 text-sm mb-3">
                Talky needs additional permissions to function properly.
              </p>
              <div className="space-y-2 text-sm">
                {!permissions.accessibility && (
                  <div className="flex items-center gap-2 text-amber-300">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Accessibility access needed for text insertion
                  </div>
                )}
                {!permissions.microphone && (
                  <div className="flex items-center gap-2 text-amber-300">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Microphone access needed for recording
                  </div>
                )}
              </div>
              <button
                onClick={checkPermissions}
                className="mt-3 px-4 py-2 bg-amber-500 text-gray-900 rounded-lg font-medium hover:bg-amber-400"
              >
                Open System Preferences
              </button>
            </div>
          )}

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Speech-to-Text Engine</h2>
            <div className="space-y-3">
              <EngineOption
                id="whisper"
                label="Whisper.cpp"
                description="High accuracy, works offline after model download"
                isLocal={true}
                selected={settings.engine === 'whisper'}
                onChange={() => updateSetting('engine', 'whisper')}
              />
              <EngineOption
                id="vosk"
                label="Vosk"
                description="Faster, lighter weight option"
                isLocal={true}
                selected={settings.engine === 'vosk'}
                onChange={() => updateSetting('engine', 'vosk')}
              />
              <EngineOption
                id="webspeech"
                label="Web Speech API"
                description="Browser-based, may require internet"
                isLocal={false}
                selected={settings.engine === 'webspeech'}
                onChange={() => updateSetting('engine', 'webspeech')}
              />
            </div>
          </section>

          {settings.engine === 'whisper' && (
            <section className="mb-8">
              <h2 className="text-lg font-semibold mb-4">Whisper Model</h2>
              <div className="relative">
                <select
                  value={settings.whisperModel}
                  onChange={(e) => handleWhisperModelChange(e.target.value as WhisperModelSize)}
                  disabled={downloadModel !== null}
                  className="select pr-10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {WHISPER_MODELS.map(model => (
                    <option key={model.name} value={model.size}>
                      {model.displayName} (~{model.fileSizeMB} MB)
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
              </div>
              <p className="mt-2 text-sm text-gray-400">
                Selected: {selectedWhisperModel?.displayName} (~{selectedWhisperModel?.fileSizeMB} MB)
              </p>
            </section>
          )}

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Language</h2>
            <div className="relative mb-3">
              <select
                value={settings.language}
                onChange={(e) => updateSetting('language', e.target.value)}
                className="select pr-10"
              >
                {SUPPORTED_LANGUAGES.map(lang => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoDetectLanguage}
                onChange={(e) => updateSetting('autoDetectLanguage', e.target.checked)}
                className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-primary-500 focus:ring-primary-500"
              />
              Auto-detect language (less accurate)
            </label>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Hotkey</h2>
            <div className="flex items-center gap-3">
              <kbd className="text-lg px-4 py-2">
                {settings.hotkey.replace('CommandOrControl', 'Ctrl').replace(/\+/g, ' + ')}
              </kbd>
              <button className="btn btn-ghost text-sm">Change</button>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Overlay</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Mode</label>
                <div className="flex gap-4">
                  {(['auto', 'standard', 'minimal', 'hidden'] as OverlayMode[]).map(mode => (
                    <label key={mode} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="overlayMode"
                        value={mode}
                        checked={settings.overlayMode === mode}
                        onChange={() => updateSetting('overlayMode', mode)}
                        className="radio-input"
                      />
                      <span className="text-sm capitalize">{mode}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {settings.overlayMode === 'auto' && 'Automatically detect terminal windows and use minimal overlay'}
                  {settings.overlayMode === 'standard' && 'Full overlay with hotkey hint at cursor position'}
                  {settings.overlayMode === 'minimal' && 'Smaller overlay at screen corner'}
                  {settings.overlayMode === 'hidden' && 'No overlay, rely on tray icon only'}
                </p>
              </div>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4">General</h2>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.startup}
                onChange={(e) => updateSetting('startup', e.target.checked)}
                className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-primary-500 focus:ring-primary-500"
              />
              <span>Start Talky on login</span>
            </label>
          </section>

          <div className="flex items-center gap-3 pt-4 border-t border-gray-800">
            <button
              onClick={handleSave}
              disabled={saving}
              className="btn btn-primary flex items-center gap-2"
            >
              {saving ? 'Saving...' : saved ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved
                </>
              ) : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EngineOptionProps {
  id: STTEngineType;
  label: string;
  description: string;
  isLocal: boolean;
  selected: boolean;
  onChange: () => void;
}

function EngineOption({ id, label, description, isLocal, selected, onChange }: EngineOptionProps) {
  return (
    <div
      onClick={onChange}
      className={`radio-option ${selected ? 'selected' : ''}`}
    >
      <input
        type="radio"
        name="engine"
        value={id}
        checked={selected}
        onChange={onChange}
        className="radio-input"
      />
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-medium">{label}</span>
          {isLocal ? (
            <span className="privacy-badge local">
              <Shield className="w-3 h-3" />
              100% Local
            </span>
          ) : (
            <span className="privacy-badge cloud">
              <AlertTriangle className="w-3 h-3" />
              May use cloud
            </span>
          )}
        </div>
        <p className="text-sm text-gray-400 mt-1">{description}</p>
      </div>
    </div>
  );
}
