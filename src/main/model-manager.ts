import { app } from 'electron';
import { join } from 'path';
import { createWriteStream, existsSync, statSync, mkdirSync, unlinkSync } from 'fs';
import * as https from 'https';
import type { IncomingMessage } from 'http';
import { WHISPER_MODELS, WHISPER_MODEL_URL } from '../shared/constants';
import type { WhisperModelSize } from '../shared/types';

export interface DownloadProgress {
  bytesDownloaded: number;
  totalBytes: number;
  percent: number;
}

export interface ModelInfo {
  name: string;
  size: WhisperModelSize;
  path: string;
  fileSizeMB: number;
  exists: boolean;
}

class ModelManager {
  private modelDir: string;
  
  constructor() {
    const userDataPath = app.getPath('userData');
    this.modelDir = join(userDataPath, 'models', 'whisper');
    
    if (!existsSync(this.modelDir)) {
      mkdirSync(this.modelDir, { recursive: true });
    }
  }
  
  getModelPath(modelName: string): string {
    const model = WHISPER_MODELS.find(m => m.name === modelName || m.size === modelName);
    const fileName = model ? `ggml-${model.size}.bin` : `ggml-${modelName}.bin`;
    return join(this.modelDir, fileName);
  }
  
  getModelPathBySize(size: WhisperModelSize): string {
    return join(this.modelDir, `ggml-${size}.bin`);
  }
  
  async isModelDownloaded(size: WhisperModelSize): Promise<boolean> {
    const path = this.getModelPathBySize(size);
    return existsSync(path);
  }
  
  getModelInfo(size: WhisperModelSize): ModelInfo | null {
    const model = WHISPER_MODELS.find(m => m.size === size);
    if (!model) return null;
    
    const path = this.getModelPathBySize(size);
    const exists = existsSync(path);
    let fileSizeMB = model.fileSizeMB;
    
    if (exists) {
      try {
        const stats = statSync(path);
        fileSizeMB = Math.round(stats.size / (1024 * 1024));
      } catch (error) {
        console.error('Failed to get model file stats:', error);
      }
    }
    
    return {
      name: model.name,
      size: model.size,
      path,
      fileSizeMB,
      exists,
    };
  }
  
  listModels(): ModelInfo[] {
    return WHISPER_MODELS.map(model => {
      const path = this.getModelPathBySize(model.size);
      const exists = existsSync(path);
      let fileSizeMB = model.fileSizeMB;
      
      if (exists) {
        try {
          const stats = statSync(path);
          fileSizeMB = Math.round(stats.size / (1024 * 1024));
        } catch (error) {
          console.error('Failed to get model file stats:', error);
        }
      }
      
      return {
        name: model.name,
        size: model.size,
        path,
        fileSizeMB,
        exists,
      };
    });
  }
  
  listDownloadedModels(): ModelInfo[] {
    return this.listModels().filter(m => m.exists);
  }
  
  async downloadModel(
    size: WhisperModelSize,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<{ success: boolean; error?: string }> {
    const model = WHISPER_MODELS.find(m => m.size === size);
    if (!model) {
      return { success: false, error: `Unknown model size: ${size}` };
    }
    
    const targetPath = this.getModelPathBySize(size);
    
    if (existsSync(targetPath)) {
      return { success: true };
    }
    
    const fileName = `ggml-${size}.bin`;
    const url = `${WHISPER_MODEL_URL}/${fileName}`;
    
    try {
      await this.downloadFile(url, targetPath, onProgress);
      return { success: true };
    } catch (error) {
      console.error('Failed to download model:', error);
      if (existsSync(targetPath)) {
        try {
          unlinkSync(targetPath);
        } catch (e) {
          console.error('Failed to cleanup partial download:', e);
        }
      }
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Download failed' 
      };
    }
  }
  
  private downloadFile(
    url: string,
    targetPath: string,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const file = createWriteStream(targetPath);
      let totalBytes = 0;
      let bytesDownloaded = 0;
      
      const request = (url: string) => {
        https.get(url, (response: IncomingMessage) => {
          if (response.statusCode === 301 || response.statusCode === 302) {
            const redirectUrl = response.headers.location;
            if (redirectUrl) {
              request(redirectUrl);
              return;
            }
          }
          
          if (response.statusCode !== 200) {
            reject(new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`));
            return;
          }
          
          totalBytes = parseInt(response.headers['content-length'] || '0', 10);
          
          response.on('data', (chunk: Buffer) => {
            bytesDownloaded += chunk.length;
            
            if (onProgress) {
              onProgress({
                bytesDownloaded,
                totalBytes,
                percent: totalBytes > 0 ? Math.round((bytesDownloaded / totalBytes) * 100) : 0,
              });
            }
          });
          
          response.pipe(file);
          
          file.on('finish', () => {
            file.close();
            resolve();
          });
        }).on('error', (err: Error) => {
          file.close();
          reject(err);
        });
      };
      
      request(url);
    });
  }
  
  deleteModel(size: WhisperModelSize): boolean {
    const path = this.getModelPathBySize(size);
    
    if (existsSync(path)) {
      try {
        unlinkSync(path);
        return true;
      } catch (error) {
        console.error('Failed to delete model:', error);
        return false;
      }
    }
    
    return false;
  }
  
  getStorageUsage(): { totalMB: number; models: { size: WhisperModelSize; mb: number }[] } {
    const downloaded = this.listDownloadedModels();
    const models = downloaded.map(m => ({
      size: m.size,
      mb: m.fileSizeMB,
    }));
    
    const totalMB = models.reduce((sum, m) => sum + m.mb, 0);
    
    return { totalMB, models };
  }
}

export const modelManager = new ModelManager();
