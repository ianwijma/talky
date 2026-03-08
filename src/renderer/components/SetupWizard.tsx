import React, { useState, useEffect } from 'react';
import { Mic, Shield, AlertTriangle, Download, Check, Loader } from 'lucide-react';
import type { STTEngineType, WhisperModelSize, AppSettings } from '../../shared/types';
import { WHISPER_MODELS, SUPPORTED_LANGUAGES, DEFAULT_SETTINGS } from '../../shared/constants';
import { TitleBar } from './TitleBar';

interface SetupWizardProps {
  onComplete: (settings: Partial<AppSettings>) => Promise<void>;
}

type WizardStep = 'engine' | 'download' | 'permissions' | 'complete';

export function SetupWizard({ onComplete }: SetupWizardProps) {
  const [step, setStep] = useState<WizardStep>('engine');
  const [engine, setEngine] = useState<STTEngineType>('whisper');
  const [whisperModel, setWhisperModel] = useState<WhisperModelSize>('base');
  const [language, setLanguage] = useState(DEFAULT_SETTINGS.language);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadComplete, setDownloadComplete] = useState(false);
  const [permissions, setPermissions] = useState({ accessibility: true, microphone: true });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step === 'permissions' && window.talky.platform === 'darwin') {
      checkPermissions();
    }
  }, [step]);

  const checkPermissions = async () => {
    const result = await window.talky.permissions.check();
    setPermissions(result);
  };

  const handleEngineSelect = (selectedEngine: STTEngineType) => {
    setEngine(selectedEngine);
  };

  const handleNext = async () => {
    setError(null);

    if (step === 'engine') {
      if (engine === 'webspeech') {
        setStep('permissions');
      } else {
        setStep('download');
        startDownload();
      }
    } else if (step === 'download') {
      setStep('permissions');
    } else if (step === 'permissions') {
      await handleComplete();
    }
  };

  const startDownload = async () => {
    setDownloadProgress(0);
    setDownloadComplete(false);
    setError(null);

    if (engine === 'whisper') {
      try {
        const result = await window.talky.model.download(whisperModel, (progress) => {
          setDownloadProgress(progress.percent);
        });
        
        if (result.success) {
          setDownloadComplete(true);
        } else {
          setError(result.error || 'Download failed');
        }
      } catch (err) {
        setError('Failed to download model. Please try again.');
        console.error(err);
      }
    } else if (engine === 'vosk') {
      setDownloadProgress(100);
      setDownloadComplete(true);
    }
  };

  const handleComplete = async () => {
    try {
      await onComplete({
        engine,
        whisperModel,
        language,
        modelDownloaded: engine === 'webspeech' || downloadComplete,
      });
    } catch (err) {
      setError('Failed to save settings. Please try again.');
      console.error(err);
    }
  };

  const canProceed = () => {
    if (step === 'engine') return true;
    if (step === 'download') return downloadComplete;
    if (step === 'permissions') {
      if (window.talky.platform !== 'darwin') return true;
      return permissions.accessibility && permissions.microphone;
    }
    return true;
  };

  return (
    <div className="app-layout">
      <TitleBar title="Talky - Setup" />
      <div className="app-content flex items-center justify-center p-6">
        <div className="max-w-xl w-full">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold mb-2">Welcome to Talky</h1>
            <p className="text-gray-400">Let's set up your speech-to-text experience.</p>
          </div>

        <div className="bg-gray-800 rounded-2xl p-6">
          {step === 'engine' && (
            <EngineStep
              engine={engine}
              whisperModel={whisperModel}
              language={language}
              onEngineSelect={handleEngineSelect}
              onModelSelect={setWhisperModel}
              onLanguageSelect={setLanguage}
            />
          )}

          {step === 'download' && (
            <DownloadStep
              engine={engine}
              whisperModel={whisperModel}
              progress={downloadProgress}
              complete={downloadComplete}
            />
          )}

          {step === 'permissions' && (
            <PermissionsStep
              permissions={permissions}
              onCheck={checkPermissions}
            />
          )}

          {error && (
            <div className="mt-4 p-3 bg-red-500/20 border border-red-500 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <div className="mt-6 flex justify-between items-center">
            <div className="flex gap-2">
              {(['engine', 'download', 'permissions'] as WizardStep[]).map((s, i) => (
                <div
                  key={s}
                  className={`w-2 h-2 rounded-full ${
                    s === step ? 'bg-primary-500' : 
                    ['engine', 'download', 'permissions'].indexOf(step) > i 
                      ? 'bg-primary-500/50' 
                      : 'bg-gray-600'
                  }`}
                />
              ))}
            </div>
            
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="btn btn-primary flex items-center gap-2"
            >
              {step === 'permissions' ? 'Start Using Talky' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

interface EngineStepProps {
  engine: STTEngineType;
  whisperModel: WhisperModelSize;
  language: string;
  onEngineSelect: (engine: STTEngineType) => void;
  onModelSelect: (model: WhisperModelSize) => void;
  onLanguageSelect: (lang: string) => void;
}

function EngineStep({ engine, whisperModel, language, onEngineSelect, onModelSelect, onLanguageSelect }: EngineStepProps) {
  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choose Engine</h2>
      
      <div className="space-y-3 mb-6">
        <EngineCard
          id="whisper"
          label="Whisper.cpp"
          description="High accuracy, works completely offline after download"
          isLocal={true}
          selected={engine === 'whisper'}
          onClick={() => onEngineSelect('whisper')}
        />
        <EngineCard
          id="vosk"
          label="Vosk"
          description="Faster, lighter weight alternative"
          isLocal={true}
          selected={engine === 'vosk'}
          onClick={() => onEngineSelect('vosk')}
        />
        <EngineCard
          id="webspeech"
          label="Web Speech API"
          description="No download required, but may send data to cloud"
          isLocal={false}
          selected={engine === 'webspeech'}
          onClick={() => onEngineSelect('webspeech')}
        />
      </div>

      {engine === 'whisper' && (
        <div className="mb-6">
          <label className="block text-sm text-gray-400 mb-2">Model Size</label>
          <select
            value={whisperModel}
            onChange={(e) => onModelSelect(e.target.value as WhisperModelSize)}
            className="select"
          >
            {WHISPER_MODELS.filter(m => m.languages.includes('en') || m.languages.includes('auto')).slice(0, 6).map(model => (
              <option key={model.name} value={model.size}>
                {model.displayName} (~{model.fileSizeMB} MB)
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-gray-500">
            Base model is recommended for most users.
          </p>
        </div>
      )}

      <div>
        <label className="block text-sm text-gray-400 mb-2">Language</label>
        <select
          value={language}
          onChange={(e) => onLanguageSelect(e.target.value)}
          className="select"
        >
          {SUPPORTED_LANGUAGES.slice(0, 10).map(lang => (
            <option key={lang.code} value={lang.code}>
              {lang.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

interface EngineCardProps {
  id: STTEngineType;
  label: string;
  description: string;
  isLocal: boolean;
  selected: boolean;
  onClick: () => void;
}

function EngineCard({ id, label, description, isLocal, selected, onClick }: EngineCardProps) {
  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
        selected 
          ? 'border-primary-500 bg-primary-500/10' 
          : 'border-gray-700 hover:border-gray-600'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="font-medium">{label}</span>
        {isLocal ? (
          <span className="privacy-badge local">
            <Shield className="w-3 h-3" />
            100% Local
          </span>
        ) : (
          <span className="privacy-badge cloud">
            <AlertTriangle className="w-3 h-3" />
            Not Private
          </span>
        )}
      </div>
      <p className="text-sm text-gray-400">{description}</p>
    </div>
  );
}

interface DownloadStepProps {
  engine: STTEngineType;
  whisperModel: WhisperModelSize;
  progress: number;
  complete: boolean;
}

function DownloadStep({ engine, whisperModel, progress, complete }: DownloadStepProps) {
  const model = WHISPER_MODELS.find(m => m.size === whisperModel);
  const displayProgress = Math.min(100, Math.round(progress));

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Download Model</h2>
      
      <div className="bg-gray-700/50 rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="font-medium">{model?.displayName || 'Model'}</span>
          {complete ? (
            <Check className="w-5 h-5 text-green-500" />
          ) : (
            <Loader className="w-5 h-5 animate-spin text-primary-500" />
          )}
        </div>
        
        <div className="h-2 bg-gray-700 rounded-full overflow-hidden mb-2">
          <div
            className="h-full bg-primary-500 transition-all duration-300"
            style={{ width: `${displayProgress}%` }}
          />
        </div>
        
        <div className="flex justify-between text-sm text-gray-400">
          <span>{complete ? 'Download complete' : 'Downloading...'}</span>
          <span>{displayProgress}%</span>
        </div>
      </div>

      <p className="text-sm text-gray-400">
        {complete 
          ? 'Model downloaded successfully. Click Continue to proceed.'
          : 'This may take a few minutes depending on your internet connection.'}
      </p>
    </div>
  );
}

interface PermissionsStepProps {
  permissions: { accessibility: boolean; microphone: boolean };
  onCheck: () => void;
}

function PermissionsStep({ permissions, onCheck }: PermissionsStepProps) {
  const isMac = window.talky.platform === 'darwin';

  if (!isMac) {
    return (
      <div>
        <h2 className="text-xl font-semibold mb-4">Ready!</h2>
        <p className="text-gray-400 mb-4">
          Talky is ready to use. Press <kbd>Ctrl+Shift+Space</kbd> to start recording.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Permissions</h2>
      <p className="text-gray-400 mb-4">
        Talky needs a few permissions to work properly.
      </p>

      <div className="space-y-3">
        <PermissionRow
          label="Accessibility"
          description="Required to insert text into applications"
          granted={permissions.accessibility}
        />
        <PermissionRow
          label="Microphone"
          description="Required to record your voice"
          granted={permissions.microphone}
        />
      </div>

      {(!permissions.accessibility || !permissions.microphone) && (
        <button
          onClick={onCheck}
          className="mt-4 btn btn-secondary w-full"
        >
          Open System Preferences
        </button>
      )}
    </div>
  );
}

interface PermissionRowProps {
  label: string;
  description: string;
  granted: boolean;
}

function PermissionRow({ label, description, granted }: PermissionRowProps) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-700/50 rounded-lg">
      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
        granted ? 'bg-green-500' : 'bg-gray-600'
      }`}>
        {granted && <Check className="w-4 h-4 text-white" />}
      </div>
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-sm text-gray-400">{description}</div>
      </div>
    </div>
  );
}
