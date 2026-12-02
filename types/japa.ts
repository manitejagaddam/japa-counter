export type ThemeMode = 'light' | 'dark' | 'amoled' | 'saffron';
export type LanguageCode =
  | 'en'
  | 'hi'
  | 'te'
  | 'ta'
  | 'kn'
  | 'ml'
  | 'bn'
  | 'gu'
  | 'or';
export type SoundChoice =
  | 'bell'
  | 'bowl'
  | 'click'
  | 'ghanta'
  | 'rudraksha'
  | 'shankha'
  | 'none';
export type DroneChoice = 'none' | 'tanpura' | 'om';
export type BeadStyle = 'classic' | 'rudraksha' | 'tulsi' | 'sphatik' | 'lotus';
export type HapticIntensity = 'light' | 'medium' | 'heavy';
export type CountingVisualMode = 'ring' | 'mala';
export type MantraFontStyle = 'serif' | 'sans' | 'mono';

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
  // Add-on fields
  pacingIntervalSec: number | null;
  referenceAudioUri: string | null;
  sankalpaTargetCount: number | null;
  sankalpaEndDate: string | null; // "YYYY-MM-DD"
  notes: string;
  namavaliMode: boolean;
  // Batch 1 management & display fields
  category: string;
  locked: boolean;
  hidden: boolean;
  sittingTargetMalas: number | null;
  completionMessage: string | null;
  autoCountEnabled: boolean;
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
  pacingIntervalSec?: number | null;
  referenceAudioUri?: string | null;
  sankalpaTargetCount?: number | null;
  sankalpaEndDate?: string | null;
  notes?: string;
  namavaliMode?: boolean;
  category?: string;
  locked?: boolean;
  hidden?: boolean;
  sittingTargetMalas?: number | null;
  completionMessage?: string | null;
  autoCountEnabled?: boolean;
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
  beadStyle: BeadStyle;
  droneSound: DroneChoice;
  droneVolume: number;
  autoBackupEnabled: boolean;
  lastAutoBackupDate: string | null;
  biometricLockEnabled: boolean;
  volumeButtonCounting: boolean;
  proximityCounting: boolean;
  fontStyle: MantraFontStyle;
  tapDebounceMs: number;
  quarterChimeEnabled: boolean;
  swipeToCount: boolean;
  holdToRepeat: boolean;
  nightDimLevel: number;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  settings: AppSettings;
  counters: Counter[];
  dailyLogs: DailyLog[];
}
