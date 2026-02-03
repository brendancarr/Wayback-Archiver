export interface CDXRecord {
  urlkey: string;
  timestamp: string;
  original: string;
  mimetype: string;
  statuscode: string;
  digest: string;
  length: string;
}

export interface SearchParams {
  url: string;
  from?: string;
  to?: string;
  limit?: number;
  matchType?: 'exact' | 'prefix' | 'domain';
}

export interface DownloadProgress {
  total: number;
  current: number;
  status: 'idle' | 'preparing' | 'downloading' | 'zipping' | 'complete' | 'error';
  currentFile?: string;
}

export enum FileType {
  HTML = 'html',
  IMAGE = 'image',
  CSS = 'css',
  JS = 'js',
  OTHER = 'other',
}