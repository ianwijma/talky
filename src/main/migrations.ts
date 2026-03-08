import { app } from 'electron';
import { join } from 'path';
import { existsSync, copyFileSync, readdirSync, statSync, unlinkSync } from 'fs';
import { CONFIG_VERSION } from '../shared/constants';
import type { AppSettings, WhisperModelSize } from '../shared/types';

interface Migration {
  version: number;
  migrate: (settings: any) => Promise<any>;
}

function getModelPath(size: WhisperModelSize): string {
  const userDataPath = app.getPath('userData');
  return join(userDataPath, 'models', 'whisper', `ggml-${size}.bin`);
}

function modelExists(size: WhisperModelSize): boolean {
  return existsSync(getModelPath(size));
}

const migrations: Migration[] = [
  {
    version: 1,
    migrate: async (settings: any) => {
      if (settings.modelDownloaded === true) {
        const modelSize = settings.whisperModel as WhisperModelSize;
        if (modelSize && !modelExists(modelSize)) {
          console.log('Migration v1: modelDownloaded was true but model file not found, resetting to false');
          settings.modelDownloaded = false;
        }
      }
      
      settings.configVersion = 1;
      return settings;
    },
  },
];

function getConfigPath(): string {
  const userDataPath = app.getPath('userData');
  return join(userDataPath, 'config.json');
}

function getBackupDir(): string {
  const userDataPath = app.getPath('userData');
  return join(userDataPath, 'backups');
}

function backupConfig(): string | null {
  try {
    const configPath = getConfigPath();
    
    if (!existsSync(configPath)) {
      return null;
    }
    
    const backupDir = getBackupDir();
    if (!existsSync(backupDir)) {
      const { mkdirSync } = require('fs');
      mkdirSync(backupDir, { recursive: true });
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = join(backupDir, `config.backup.${timestamp}.json`);
    
    copyFileSync(configPath, backupPath);
    console.log('Config backed up to:', backupPath);
    
    cleanupOldBackups(backupDir);
    
    return backupPath;
  } catch (error) {
    console.error('Failed to backup config:', error);
    return null;
  }
}

function cleanupOldBackups(backupDir: string, keepCount: number = 5) {
  try {
    if (!existsSync(backupDir)) {
      return;
    }
    
    const files = readdirSync(backupDir)
      .filter(f => f.startsWith('config.backup.') && f.endsWith('.json'))
      .map(f => ({
        name: f,
        path: join(backupDir, f),
        mtime: statSync(join(backupDir, f)).mtime.getTime(),
      }))
      .sort((a, b) => b.mtime - a.mtime);
    
    if (files.length > keepCount) {
      const toDelete = files.slice(keepCount);
      for (const file of toDelete) {
        try {
          unlinkSync(file.path);
          console.log('Deleted old backup:', file.name);
        } catch (e) {
          console.error('Failed to delete old backup:', file.name, e);
        }
      }
    }
  } catch (error) {
    console.error('Failed to cleanup old backups:', error);
  }
}

export async function runMigrations(settings: any): Promise<any> {
  const currentVersion = settings.configVersion || 0;
  
  if (currentVersion >= CONFIG_VERSION) {
    return settings;
  }
  
  console.log(`Running migrations from v${currentVersion} to v${CONFIG_VERSION}`);
  
  const neededMigrations = migrations.filter(m => m.version > currentVersion);
  
  if (neededMigrations.length > 0) {
    backupConfig();
  }
  
  let migratedSettings = { ...settings };
  
  for (const migration of neededMigrations.sort((a, b) => a.version - b.version)) {
    console.log(`Running migration to v${migration.version}`);
    try {
      migratedSettings = await migration.migrate(migratedSettings);
    } catch (error) {
      console.error(`Migration to v${migration.version} failed:`, error);
      throw error;
    }
  }
  
  console.log('Migrations completed successfully');
  
  return migratedSettings;
}

export { backupConfig, cleanupOldBackups };
