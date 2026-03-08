import type { AppSettings, WhisperModel } from './types';

export const CONFIG_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  configVersion: CONFIG_VERSION,
  engine: 'whisper',
  hotkey: 'CommandOrControl+Shift+Space',
  whisperModel: 'base',
  voskModel: 'vosk-model-small-en-us',
  language: 'en-US',
  autoDetectLanguage: false,
  insertMode: 'type',
  showOverlay: true,
  overlayMode: 'auto',
  overlayPosition: 'cursor',
  theme: 'system',
  startup: false,
  firstRun: true,
  modelDownloaded: false,
};

export const WHISPER_MODELS: WhisperModel[] = [
  {
    name: 'tiny.en',
    size: 'tiny',
    displayName: 'Tiny (English)',
    fileSizeMB: 75,
    languages: ['en'],
  },
  {
    name: 'tiny',
    size: 'tiny',
    displayName: 'Tiny (Multilingual)',
    fileSizeMB: 75,
    languages: ['auto'],
  },
  {
    name: 'base.en',
    size: 'base',
    displayName: 'Base (English)',
    fileSizeMB: 142,
    languages: ['en'],
  },
  {
    name: 'base',
    size: 'base',
    displayName: 'Base (Multilingual)',
    fileSizeMB: 142,
    languages: ['auto'],
  },
  {
    name: 'small.en',
    size: 'small',
    displayName: 'Small (English)',
    fileSizeMB: 466,
    languages: ['en'],
  },
  {
    name: 'small',
    size: 'small',
    displayName: 'Small (Multilingual)',
    fileSizeMB: 466,
    languages: ['auto'],
  },
  {
    name: 'medium.en',
    size: 'medium',
    displayName: 'Medium (English)',
    fileSizeMB: 1500,
    languages: ['en'],
  },
  {
    name: 'medium',
    size: 'medium',
    displayName: 'Medium (Multilingual)',
    fileSizeMB: 1500,
    languages: ['auto'],
  },
  {
    name: 'large-v3',
    size: 'large',
    displayName: 'Large (Multilingual)',
    fileSizeMB: 2900,
    languages: ['auto'],
  },
];

export const SUPPORTED_LANGUAGES = [
  { code: 'en-US', name: 'English (US)' },
  { code: 'en-GB', name: 'English (UK)' },
  { code: 'de-DE', name: 'German' },
  { code: 'fr-FR', name: 'French' },
  { code: 'es-ES', name: 'Spanish' },
  { code: 'it-IT', name: 'Italian' },
  { code: 'pt-BR', name: 'Portuguese (Brazil)' },
  { code: 'pt-PT', name: 'Portuguese (Portugal)' },
  { code: 'nl-NL', name: 'Dutch' },
  { code: 'pl-PL', name: 'Polish' },
  { code: 'ru-RU', name: 'Russian' },
  { code: 'zh-CN', name: 'Chinese (Simplified)' },
  { code: 'zh-TW', name: 'Chinese (Traditional)' },
  { code: 'ja-JP', name: 'Japanese' },
  { code: 'ko-KR', name: 'Korean' },
  { code: 'uk-UA', name: 'Ukrainian' },
  { code: 'cs-CZ', name: 'Czech' },
  { code: 'sv-SE', name: 'Swedish' },
  { code: 'tr-TR', name: 'Turkish' },
  { code: 'ar-SA', name: 'Arabic' },
  { code: 'hi-IN', name: 'Hindi' },
];

export const WHISPER_MODEL_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main';

export const VOSK_MODEL_URL = 'https://alphacephei.com/vosk/models';

export const APP_NAME = 'Talky';

export const TERMINAL_IDENTIFIERS = [
  'iterm',
  'terminal',
  'alacritty',
  'kitty',
  'gnome-terminal',
  'konsole',
  'xterm',
  'foot',
  'tmux',
  'screen',
  'wezterm',
  'warp',
  'hyper',
  'terminator',
  'tilix',
  'guake',
  'yakuake',
];
