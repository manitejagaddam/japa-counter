import { DEFAULT_MILESTONES } from '@/constants/themes';
import { AppSettings, Counter } from '@/types/japa';
import { normalizeBeadsPerMala, normalizeStepSize } from '@/utils/counting';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'saffron',
  accentColor: '#C26D27',
  language: 'en',
  tapSound: 'click',
  completionSound: 'bell',
  hapticIntensity: 'medium',
  milestones: [...DEFAULT_MILESTONES],
  onboardingCompleted: false,
  mantraFontSize: 28,
  showTransliteration: true,
  showMeaning: true,
  leftHandedMode: false,
  keepScreenAwake: false,
  visualMode: 'mala',
  tapAreaRatio: 0.66,
  beadStyle: 'classic',
  droneSound: 'none',
  droneVolume: 0.35,
  autoBackupEnabled: true,
  lastAutoBackupDate: null,
  biometricLockEnabled: false,
  volumeButtonCounting: true,
  proximityCounting: false,
  fontStyle: 'serif',
  tapDebounceMs: 60,
  quarterChimeEnabled: false,
  swipeToCount: false,
  holdToRepeat: false,
  nightDimLevel: 0,
  reduceMotion: false,
  colorBlindSafe: false,
  homeViewMode: 'list',
  homeSortBy: 'custom',
  lastUsedCounterId: null,
  favoritePresetIds: [],
  customPresets: [],
  streakFreezeDays: 0,
  defaultBeadsPerMala: 108,
  defaultStepSize: 1,
  timeFormat: '12h',
  firstDayOfWeek: 1,
  dayRolloverHour: 0,
  chimeVolume: 0.8,
  playsInSilentMode: false,
  voiceAnnounceInterval: 0,
  backupReminderDays: 0,
  panchangRemindersEnabled: false,
  shakeAction: 'none',
  tapButtonShape: 'ring',
  countingCoachmarkSeen: false,
  timezoneOffsetMin: null,
  reminderSoundEnabled: true,
  streakReminderEnabled: false,
  persistentSessionNotification: false,
  quietRespectDnd: false,
};

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

export function sanitizeWeekdays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...ALL_WEEKDAYS];
  const valid = Array.from(
    new Set(
      raw
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    )
  ).sort((a, b) => a - b);
  return valid.length > 0 ? valid : [...ALL_WEEKDAYS];
}

export function sanitizeSettings(raw?: Partial<AppSettings> | null): AppSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    milestones:
      Array.isArray(raw.milestones) && raw.milestones.length > 0
        ? raw.milestones
        : [...DEFAULT_MILESTONES],
    favoritePresetIds: Array.isArray(raw.favoritePresetIds) ? raw.favoritePresetIds : [],
    customPresets: Array.isArray(raw.customPresets) ? raw.customPresets : [],
    streakFreezeDays:
      typeof raw.streakFreezeDays === 'number' && raw.streakFreezeDays >= 0
        ? Math.min(2, Math.floor(raw.streakFreezeDays))
        : 0,
    defaultBeadsPerMala: normalizeBeadsPerMala(raw.defaultBeadsPerMala ?? 108),
    defaultStepSize: normalizeStepSize(raw.defaultStepSize ?? 1),
    timeFormat: raw.timeFormat === '24h' ? '24h' : '12h',
    firstDayOfWeek: raw.firstDayOfWeek === 0 ? 0 : 1,
    dayRolloverHour:
      typeof raw.dayRolloverHour === 'number' && raw.dayRolloverHour >= 0
        ? Math.min(6, Math.floor(raw.dayRolloverHour))
        : 0,
    chimeVolume:
      typeof raw.chimeVolume === 'number' && raw.chimeVolume >= 0.1
        ? Math.min(1, Number(raw.chimeVolume))
        : 0.8,
    playsInSilentMode: Boolean(raw.playsInSilentMode),
    voiceAnnounceInterval:
      typeof raw.voiceAnnounceInterval === 'number' && raw.voiceAnnounceInterval >= 0
        ? Math.floor(raw.voiceAnnounceInterval)
        : 0,
    backupReminderDays:
      typeof raw.backupReminderDays === 'number' && raw.backupReminderDays >= 0
        ? Math.floor(raw.backupReminderDays)
        : 0,
    panchangRemindersEnabled: Boolean(raw.panchangRemindersEnabled),
    shakeAction:
      raw.shakeAction === 'count' || raw.shakeAction === 'reset' ? raw.shakeAction : 'none',
    tapButtonShape:
      raw.tapButtonShape === 'orb' || raw.tapButtonShape === 'compact'
        ? raw.tapButtonShape
        : 'ring',
    countingCoachmarkSeen: Boolean(raw.countingCoachmarkSeen),
    timezoneOffsetMin:
      typeof raw.timezoneOffsetMin === 'number' &&
      Number.isFinite(raw.timezoneOffsetMin) &&
      raw.timezoneOffsetMin >= -720 &&
      raw.timezoneOffsetMin <= 840
        ? Math.round(raw.timezoneOffsetMin)
        : null,
    reminderSoundEnabled: raw.reminderSoundEnabled !== false,
    streakReminderEnabled: Boolean(raw.streakReminderEnabled),
    persistentSessionNotification: Boolean(raw.persistentSessionNotification),
    quietRespectDnd: Boolean(raw.quietRespectDnd),
  };
}

export function sanitizeCounter(c: Partial<Counter> & Pick<Counter, 'id' | 'name'>): Counter {
  const now = new Date().toISOString();
  return {
    id: c.id,
    name: c.name,
    mantraText: c.mantraText ?? '',
    transliteration: c.transliteration ?? '',
    meaning: c.meaning ?? '',
    beadsPerMala: normalizeBeadsPerMala(c.beadsPerMala ?? 108),
    totalCount: Math.max(0, Math.floor(c.totalCount ?? 0)),
    dailyGoalMalas: c.dailyGoalMalas ?? null,
    color: c.color ?? '#C26D27',
    icon: c.icon ?? 'om',
    pinned: Boolean(c.pinned),
    archived: Boolean(c.archived),
    sortOrder: c.sortOrder ?? 0,
    createdAt: c.createdAt ?? now,
    updatedAt: c.updatedAt ?? now,
    hapticsEnabled: c.hapticsEnabled !== false,
    soundEnabled: c.soundEnabled !== false,
    bellOnCompletion: c.bellOnCompletion !== false,
    stepSize: normalizeStepSize(c.stepSize ?? 1),
    stopAtTarget: Boolean(c.stopAtTarget),
    pauseOnCompletion: Boolean(c.pauseOnCompletion),
    reminderEnabled: Boolean(c.reminderEnabled),
    reminderTime: c.reminderTime ?? null,
    reminderWeekdays: sanitizeWeekdays(c.reminderWeekdays),
    secondaryReminderTime: c.secondaryReminderTime ?? null,
    reminderMessage: c.reminderMessage ?? null,
    notificationId: c.notificationId ?? null,
    pacingIntervalSec:
      typeof c.pacingIntervalSec === 'number' && c.pacingIntervalSec >= 1
        ? Math.floor(c.pacingIntervalSec)
        : null,
    referenceAudioUri: c.referenceAudioUri ?? null,
    sankalpaTargetCount:
      typeof c.sankalpaTargetCount === 'number' && c.sankalpaTargetCount >= 1
        ? Math.floor(c.sankalpaTargetCount)
        : null,
    sankalpaEndDate: c.sankalpaEndDate ?? null,
    notes: c.notes ?? '',
    namavaliMode: Boolean(c.namavaliMode),
    category: c.category ?? 'universal',
    locked: Boolean(c.locked),
    hidden: Boolean(c.hidden),
    sittingTargetMalas:
      typeof c.sittingTargetMalas === 'number' && c.sittingTargetMalas >= 1
        ? Math.floor(c.sittingTargetMalas)
        : null,
    completionMessage: c.completionMessage ?? null,
    autoCountEnabled: Boolean(c.autoCountEnabled),
    backgroundTint: c.backgroundTint ?? 'none',
    weeklyGoalMalas:
      typeof c.weeklyGoalMalas === 'number' && c.weeklyGoalMalas >= 1
        ? Math.floor(c.weeklyGoalMalas)
        : null,
    monthlyGoalMalas:
      typeof c.monthlyGoalMalas === 'number' && c.monthlyGoalMalas >= 1
        ? Math.floor(c.monthlyGoalMalas)
        : null,
    anushthanDays:
      typeof c.anushthanDays === 'number' && c.anushthanDays >= 1
        ? Math.floor(c.anushthanDays)
        : null,
    anushthanStartDate: c.anushthanStartDate ?? null,
    dedicationText: c.dedicationText ?? null,
  };
}

export function createSeedCounters(): Counter[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'seed-om-namah-shivaya',
      name: 'Morning Shiva Japa',
      mantraText: 'ॐ नमः शिवाय',
      transliteration: 'Om Namah Shivaya',
      meaning: 'I bow to Shiva, the auspicious inner Self and supreme reality.',
      beadsPerMala: 108,
      totalCount: 0,
      dailyGoalMalas: 1,
      color: '#4B5BA6',
      icon: 'om',
      pinned: true,
      archived: false,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      hapticsEnabled: true,
      soundEnabled: true,
      bellOnCompletion: true,
      stepSize: 1,
      stopAtTarget: false,
      pauseOnCompletion: false,
      reminderEnabled: false,
      reminderTime: '07:00',
      reminderWeekdays: [0, 1, 2, 3, 4, 5, 6],
      secondaryReminderTime: null,
      reminderMessage: null,
      notificationId: null,
      pacingIntervalSec: null,
      referenceAudioUri: null,
      sankalpaTargetCount: null,
      sankalpaEndDate: null,
      notes: '',
      namavaliMode: false,
      category: 'shiva',
      locked: false,
      hidden: false,
      sittingTargetMalas: null,
      completionMessage: null,
      autoCountEnabled: false,
      backgroundTint: 'none',
      weeklyGoalMalas: null,
      monthlyGoalMalas: null,
      anushthanDays: null,
      anushthanStartDate: null,
      dedicationText: null,
    },
    {
      id: 'seed-gayatri-mantra',
      name: 'Gayatri Mantra',
      mantraText: 'ॐ भूर्भुवः स्वः\nतत्सवितुर्वरेण्यं\nभर्गो देवस्य धीमहि\nधियो यो नः प्रचोदयात्',
      transliteration:
        'Om Bhur Bhuvah Svah\nTat Savitur Varenyam\nBhargo Devasya Dhimahi\nDhiyo Yo Nah Prachodayat',
      meaning:
        'We meditate on the radiant light of the Divine Creator; may it illuminate our intellect.',
      beadsPerMala: 108,
      totalCount: 0,
      dailyGoalMalas: 1,
      color: '#9E6B1E',
      icon: 'sun',
      pinned: false,
      archived: false,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
      hapticsEnabled: true,
      soundEnabled: true,
      bellOnCompletion: true,
      stepSize: 1,
      stopAtTarget: false,
      pauseOnCompletion: false,
      reminderEnabled: false,
      reminderTime: '06:30',
      reminderWeekdays: [0, 1, 2, 3, 4, 5, 6],
      secondaryReminderTime: null,
      reminderMessage: null,
      notificationId: null,
      pacingIntervalSec: null,
      referenceAudioUri: null,
      sankalpaTargetCount: null,
      sankalpaEndDate: null,
      notes: '',
      namavaliMode: false,
      category: 'universal',
      locked: false,
      hidden: false,
      sittingTargetMalas: null,
      completionMessage: null,
      autoCountEnabled: false,
      backgroundTint: 'none',
      weeklyGoalMalas: null,
      monthlyGoalMalas: null,
      anushthanDays: null,
      anushthanStartDate: null,
      dedicationText: null,
    },
    {
      id: 'seed-hare-krishna',
      name: 'Hare Krishna Maha Mantra',
      mantraText: 'हरे कृष्ण हरे कृष्ण\nकृष्ण कृष्ण हरे हरे\nहरे राम हरे राम\nराम राम हरे हरे',
      transliteration:
        'Hare Krishna Hare Krishna\nKrishna Krishna Hare Hare\nHare Rama Hare Rama\nRama Rama Hare Hare',
      meaning: 'O Divine Energy and Lord of Love, please engage me in serene devotion.',
      beadsPerMala: 108,
      totalCount: 0,
      dailyGoalMalas: 2,
      color: '#C26D27',
      icon: 'mala',
      pinned: false,
      archived: false,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
      hapticsEnabled: true,
      soundEnabled: true,
      bellOnCompletion: true,
      stepSize: 1,
      stopAtTarget: false,
      pauseOnCompletion: false,
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderWeekdays: [0, 1, 2, 3, 4, 5, 6],
      secondaryReminderTime: null,
      reminderMessage: null,
      notificationId: null,
      pacingIntervalSec: null,
      referenceAudioUri: null,
      sankalpaTargetCount: null,
      sankalpaEndDate: null,
      notes: '',
      namavaliMode: false,
      category: 'vishnu',
      locked: false,
      hidden: false,
      sittingTargetMalas: null,
      completionMessage: null,
      autoCountEnabled: false,
      backgroundTint: 'none',
      weeklyGoalMalas: null,
      monthlyGoalMalas: null,
      anushthanDays: null,
      anushthanStartDate: null,
      dedicationText: null,
    },
  ];
}
