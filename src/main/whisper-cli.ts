import { app } from 'electron';
import { join } from 'path';
import { spawn, ChildProcess } from 'child_process';
import { existsSync } from 'fs';
import { modelManager } from './model-manager';
import type { WhisperModelSize } from '../shared/types';

export interface TranscriptionOptions {
  model: WhisperModelSize;
  language?: string;
  threads?: number;
  translate?: boolean;
}

export interface TranscriptionResult {
  text: string;
  segments?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
}

export interface StreamingCallbacks {
  onPartial?: (text: string) => void;
  onFinal?: (result: TranscriptionResult) => void;
  onError?: (error: Error) => void;
}

function getBinaryName(): string {
  const platform = process.platform;
  
  if (platform === 'darwin') {
    return 'whisper-cli';
  } else if (platform === 'linux') {
    return 'whisper-cli';
  } else if (platform === 'win32') {
    return 'whisper-cli.exe';
  }
  
  throw new Error(`Unsupported platform: ${platform}`);
}

function getBinaryPath(): string {
  const platform = process.platform;
  const arch = process.arch;
  
  let platformDir: string;
  if (platform === 'darwin') {
    platformDir = `macos-${arch}`;
  } else if (platform === 'linux') {
    platformDir = `linux-${arch}`;
  } else if (platform === 'win32') {
    platformDir = `windows-${arch}`;
  } else {
    throw new Error(`Unsupported platform: ${platform}`);
  }
  
  if (app.isPackaged) {
    return join(process.resourcesPath, 'bin', platformDir, getBinaryName());
  }
  
  return join(app.getAppPath(), 'resources', 'bin', platformDir, getBinaryName());
}

function isBinaryAvailable(): boolean {
  const path = getBinaryPath();
  const exists = existsSync(path);
  console.log(`Checking whisper-cli binary at: ${path}, exists: ${exists}`);
  return exists;
}

class WhisperCLI {
  private process: ChildProcess | null = null;
  
  getBinaryPath(): string {
    return getBinaryPath();
  }
  
  isAvailable(): boolean {
    return isBinaryAvailable();
  }
  
  async transcribe(
    audioPath: string,
    options: TranscriptionOptions
  ): Promise<TranscriptionResult> {
    const modelPath = modelManager.getModelPathBySize(options.model);
    
    if (!existsSync(modelPath)) {
      throw new Error(`Model not found: ${options.model}. Please download it first.`);
    }
    
    if (!isBinaryAvailable()) {
      throw new Error('Whisper binary not found. Please ensure whisper-cli is installed.');
    }
    
    const args = [
      '-m', modelPath,
      '-f', audioPath,
      '-otxt',
      '--output-file', audioPath.replace(/\.[^.]+$/, ''),
      '-t', String(options.threads || 4),
      '--no-prints',
    ];
    
    if (options.language) {
      args.push('-l', options.language);
    }
    
    if (options.translate) {
      args.push('--translate');
    }
    
    return new Promise((resolve, reject) => {
      const proc = spawn(getBinaryPath(), args);
      let stderr = '';
      
      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });
      
      proc.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`Whisper exited with code ${code}: ${stderr}`));
          return;
        }
        
        const outputPath = audioPath.replace(/\.[^.]+$/, '.txt');
        
        try {
          const { readFileSync, unlinkSync } = require('fs');
          const text = readFileSync(outputPath, 'utf-8').trim();
          unlinkSync(outputPath);
          
          resolve({
            text,
          });
        } catch (error) {
          reject(new Error(`Failed to read output: ${error}`));
        }
      });
      
      proc.on('error', (error) => {
        reject(new Error(`Failed to start whisper: ${error.message}`));
      });
    });
  }
  
  async transcribeStreaming(
    audioPath: string,
    options: TranscriptionOptions,
    callbacks: StreamingCallbacks
  ): Promise<TranscriptionResult> {
    const modelPath = modelManager.getModelPathBySize(options.model);
    console.log('transcribeStreaming - modelPath:', modelPath, 'audioPath:', audioPath);
    
    if (!existsSync(modelPath)) {
      throw new Error(`Model not found: ${options.model}. Please download it first.`);
    }
    
    if (!isBinaryAvailable()) {
      throw new Error('Whisper binary not found. Please ensure whisper-cli is installed.');
    }
    
    if (!existsSync(audioPath)) {
      throw new Error(`Audio file not found: ${audioPath}`);
    }
    
    const args = [
      '-m', modelPath,
      '-f', audioPath,
      '-otxt',
      '--output-file', audioPath.replace(/\.[^.]+$/, ''),
      '-t', String(options.threads || 4),
      '-nt',
      '-np',
      '-bo', '1',
    ];
    
    if (options.language) {
      args.push('-l', options.language);
    }
    
    return new Promise((resolve, reject) => {
      const binaryPath = getBinaryPath();
      console.log('Spawning whisper-cli:', binaryPath, args.join(' '));
      this.process = spawn(binaryPath, args);
      let stdout = '';
      let stderr = '';
      
      this.process.stdout?.on('data', (data) => {
        stdout += data.toString();
        console.log('whisper stdout:', data.toString().substring(0, 200));
        this.parsePartialOutput(stdout, callbacks);
      });
      
      this.process.stderr?.on('data', (data) => {
        stderr += data.toString();
        console.log('whisper stderr:', data.toString().substring(0, 200));
      });
      
      this.process.on('close', (code) => {
        this.process = null;
        console.log(`whisper-cli exited with code ${code}`);
        console.log('stdout length:', stdout.length, 'stderr length:', stderr.length);
        
        if (code !== 0) {
          const error = new Error(`Whisper exited with code ${code}: ${stderr}`);
          callbacks.onError?.(error);
          reject(error);
          return;
        }
        
        const outputPath = audioPath.replace(/\.[^.]+$/, '.txt');
        try {
          const { readFileSync } = require('fs');
          if (existsSync(outputPath)) {
            const text = readFileSync(outputPath, 'utf-8').trim();
            console.log('Read transcription from file:', text.substring(0, 200));
            const result = { text };
            callbacks.onFinal?.(result);
            resolve(result);
          } else {
            console.log('Output file not found, parsing stdout');
            const result = this.parseFinalOutput(stdout);
            console.log('Parsed result:', result);
            callbacks.onFinal?.(result);
            resolve(result);
          }
        } catch (error) {
          console.error('Failed to read output file:', error);
          reject(error);
        }
      });
      
      this.process.on('error', (error) => {
        this.process = null;
        callbacks.onError?.(error);
        reject(error);
      });
    });
  }
  
  stop() {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
  }
  
  private parsePartialOutput(output: string, callbacks: StreamingCallbacks): void {
    const lines = output.split('\n');
    const textLines = lines.filter(line => 
      line.trim() && 
      !line.startsWith('[') && 
      !line.includes('whisper') &&
      !line.includes('processing')
    );
    
    if (textLines.length > 0) {
      const partialText = textLines.join(' ').trim();
      if (partialText) {
        callbacks.onPartial?.(partialText);
      }
    }
  }
  
  private parseFinalOutput(output: string): TranscriptionResult {
    const lines = output.split('\n');
    const text = lines
      .filter(line => line.trim() && !line.startsWith('['))
      .join(' ')
      .trim();
    
    return { text };
  }
}

export const whisperCLI = new WhisperCLI();
