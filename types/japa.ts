export type ThemeMode = 'light' | 'dark' | 'amoled' | 'saffron';
export type LanguageCode = 'en' | 'hi' | 'te';
export type SoundChoice = 'bell' | 'bowl' | 'click' | 'none';
export type HapticIntensity = 'light' | 'medium' | 'heavy';
export type CountingVisualMode = 'ring' | 'mala';

export interface Counter {
  id: string;
  name: string;
  mantraText: string;
  transliteration: string;
  meaning: string;
  beadsPerMala: number;
  totalCount: number;
  dailyGoalMalas: number | null;
  color: string;
  icon: string;
  pinned: boolean;
  archived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  // Per-counter settings
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  bellOnCompletion: boolean;
  stepSize: number;
  stopAtTarget: boolean;
  pauseOnCompletion: boolean;
  // Reminder settings
  reminderEnabled: boolean;
  reminderTime: string | null; // "HH:MM" 24-hour local time
  reminderMessage: string | null;
  notificationId: string | null;
}

export interface CounterInput {
  name: string;
  mantraText?: string;
  transliteration?: string;
  meaning?: string;
  beadsPerMala?: number;
  totalCount?: number;
  dailyGoalMalas?: number | null;
  color?: string;
  icon?: string;
  pinned?: boolean;
  hapticsEnabled?: boolean;
  soundEnabled?: boolean;
  bellOnCompletion?: boolean;
  stepSize?: number;
  stopAtTarget?: boolean;
  pauseOnCompletion?: boolean;
  reminderEnabled?: boolean;
  reminderTime?: string | null;
  reminderMessage?: string | null;
}

export interface DailyLog {
  counterId: string;
  date: string; // YYYY-MM-DD in device local time
  count: number;
  malasCompleted: number;
}

export interface AppSettings {
  theme: ThemeMode;
  accentColor: string;
  language: LanguageCode;
  tapSound: SoundChoice;
  completionSound: SoundChoice;
  hapticIntensity: HapticIntensity;
  milestones: number[];
  onboardingCompleted: boolean;
  mantraFontSize: number;
  showTransliteration: boolean;
  showMeaning: boolean;
  leftHandedMode: boolean;
  keepScreenAwake: boolean;
  visualMode: CountingVisualMode;
  tapAreaRatio: number;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  settings: AppSettings;
  counters: Counter[];
  dailyLogs: DailyLog[];
}
