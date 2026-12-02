export type ThemeMode = 'light' | 'dark' | 'amoled' | 'saffron' | 'high_contrast';
export type CounterBackgroundStyle = 'none' | 'lotus' | 'mandala' | 'aura';

export interface MantraPreset {
  id: string;
  category: 'mantra' | 'shloka' | 'namavali';
  deity?: string;
  names: Partial<Record<LanguageCode, string>> & { en: string; hi: string; te: string };
  scripts: Partial<Record<LanguageCode, string>> & { en: string; hi: string; te: string };
  transliteration: string;
  meanings: Partial<Record<LanguageCode, string>> & { en: string; hi: string; te: string };
  benefits?: string;
  bestTime?: string;
  recommendedReps?: string;
  color: string;
  icon: string;
  defaultBeads: number;
  isCustom?: boolean;
}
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
export type SessionMood = 'peaceful' | 'focused' | 'devotional' | 'restless' | 'grateful';

export interface SessionLog {
  id: string;
  counterId: string;
  date: string; // YYYY-MM-DD local time
  startedAt: string; // ISO timestamp
  endedAt: string; // ISO timestamp
  durationSec: number;
  count: number;
  malasCompleted: number;
  mood: SessionMood | null;
  note: string;
}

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
  reminderWeekdays: number[]; // 0=Sun..6=Sat
  secondaryReminderTime: string | null; // Optional second "HH:MM"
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
  backgroundTint: CounterBackgroundStyle;
  // Batch 3 goals, anushthan & dedication fields
  weeklyGoalMalas: number | null;
  monthlyGoalMalas: number | null;
  anushthanDays: number | null;
  anushthanStartDate: string | null; // "YYYY-MM-DD"
  dedicationText: string | null;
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
  reminderWeekdays?: number[];
  secondaryReminderTime?: string | null;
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
  backgroundTint?: CounterBackgroundStyle;
  weeklyGoalMalas?: number | null;
  monthlyGoalMalas?: number | null;
  anushthanDays?: number | null;
  anushthanStartDate?: string | null;
  dedicationText?: string | null;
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
  reduceMotion: boolean;
  colorBlindSafe: boolean;
  homeViewMode: 'list' | 'grid';
  homeSortBy: 'custom' | 'name' | 'last_used' | 'most_chanted';
  lastUsedCounterId: string | null;
  favoritePresetIds: string[];
  customPresets: MantraPreset[];
  streakFreezeDays: number;
  defaultBeadsPerMala: number;
  defaultStepSize: number;
  timeFormat: '12h' | '24h';
  firstDayOfWeek: 0 | 1;
  dayRolloverHour: number;
  chimeVolume: number;
  playsInSilentMode: boolean;
  voiceAnnounceInterval: number;
  backupReminderDays: number;
  panchangRemindersEnabled: boolean;
  shakeAction: 'none' | 'count' | 'reset';
  tapButtonShape: 'ring' | 'orb' | 'compact';
  countingCoachmarkSeen: boolean;
  timezoneOffsetMin: number | null;
  reminderSoundEnabled: boolean;
  streakReminderEnabled: boolean;
  persistentSessionNotification: boolean;
  quietRespectDnd: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  settings: AppSettings;
  counters: Counter[];
  dailyLogs: DailyLog[];
  sessionLogs?: SessionLog[];
}
