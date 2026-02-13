export interface ProcessedImage {
  original: string; // Base64 data URL
  processed: string; // Base64 data URL
  timestamp: number;
}

export interface BrushSettings {
  size: number;
  color: string; // Hex code
  isErasing: boolean;
}

export enum AppState {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  EDITING = 'EDITING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}
