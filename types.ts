// Domain Models

export interface User {
  name: string;
  email: string;
  picture: string;
  accessToken?: string;
}

export interface StudyFile {
  id: string;
  title: string;
  author: string;
  subject: string; // Matéria/Disciplina (ex: Matemática, Direito Constitucional)
  pageCount: number;
  importedAt: string; // ISO Date
  fileName: string;
}

export type StudyStatus = 'pending' | 'completed' | 'late' | 'very_late';

export interface StudySegment {
  id: string;
  fileId: string;
  title: string;
  description: string;
  startPage: number;
  endPage: number;
  
  // Planning Data
  durationMinutes: number; // Estimated time to read
  dueDate: string; // The planned date (YYYY-MM-DD)
  isCompleted: boolean;
  completedAt?: string;

  priority: 1 | 2 | 3 | 4 | 5; // 1 lowest, 5 highest
  
  // SM-2 State (For future reviews after completion)
  nextReviewDate?: string; 
  interval: number; 
  repetition: number;
  easeFactor: number;
  
  tags: string[];
}

export interface UserPreferences {
  dailyStudyMinutes: number; // User availability
}

export interface ReviewLog {
  id: string;
  segmentId: string;
  reviewedAt: string;
  grade: 0 | 1 | 2 | 3 | 4 | 5;
  timeSpentSeconds: number;
}

export type ViewState = 'DASHBOARD' | 'LIBRARY' | 'ANALYTICS' | 'STUDY_SESSION';

export interface StudySessionParams {
  segmentId: string;
}

// PWA Install Prompt Event Type
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Global Window Extension
declare global {
  interface Window {
    deferredPrompt: BeforeInstallPromptEvent | null;
  }
}