import { StudyFile, StudySegment, ReviewLog, UserPreferences } from '../types';

const STORAGE_KEYS = {
  FILES: 'studyflow_files',
  SEGMENTS: 'studyflow_segments',
  LOGS: 'studyflow_logs',
  PREFS: 'studyflow_prefs',
};

// --- In-Memory File Registry (Since we can't store Blobs in LocalStorage) ---
// In a real Desktop App (Electron/SQLite), we would store the file path.
// For this Web Demo, we store the File object in memory. 
// If the page reloads, the user will need to re-select the file.
const fileRegistry: Record<string, File> = {};

// --- Seed Data Helper ---
const seedData = () => {
  if (localStorage.getItem(STORAGE_KEYS.FILES)) return;

  // No initial data, let the user import
  localStorage.setItem(STORAGE_KEYS.FILES, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify({ dailyStudyMinutes: 60 }));
};

// --- API (Simulating SQLite Queries) ---

export const db = {
  init: seedData,
  
  // In-Memory File Handling
  registerFile: (id: string, file: File) => {
    fileRegistry[id] = file;
  },
  
  getFileBlob: (id: string): File | undefined => {
    return fileRegistry[id];
  },

  // Preferences
  getPreferences: (): UserPreferences => JSON.parse(localStorage.getItem(STORAGE_KEYS.PREFS) || '{"dailyStudyMinutes": 60}'),
  
  savePreferences: (prefs: UserPreferences) => {
    localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(prefs));
  },

  // Files
  getFiles: (): StudyFile[] => JSON.parse(localStorage.getItem(STORAGE_KEYS.FILES) || '[]'),
  
  addFile: (file: StudyFile) => {
    const files = db.getFiles();
    localStorage.setItem(STORAGE_KEYS.FILES, JSON.stringify([...files, file]));
  },

  // Segments (The Study Plan)
  getSegments: (): StudySegment[] => JSON.parse(localStorage.getItem(STORAGE_KEYS.SEGMENTS) || '[]'),
  
  addSegment: (segment: StudySegment) => {
    const segments = db.getSegments();
    localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify([...segments, segment]));
  },
  
  addSegmentsBatch: (newSegments: StudySegment[]) => {
    const segments = db.getSegments();
    localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify([...segments, ...newSegments]));
  },

  updateSegment: (updatedSegment: StudySegment) => {
    const segments = db.getSegments();
    const index = segments.findIndex(s => s.id === updatedSegment.id);
    if (index !== -1) {
      segments[index] = updatedSegment;
      localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify(segments));
    }
  },

  deleteSegment: (id: string) => {
    const segments = db.getSegments().filter(s => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify(segments));
  },

  // Logs
  getLogs: (): ReviewLog[] => JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGS) || '[]'),
  
  addLog: (log: ReviewLog) => {
    const logs = db.getLogs();
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([...logs, log]));
  }
};