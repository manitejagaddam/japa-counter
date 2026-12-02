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
};

export function sanitizeSettings(raw?: Partial<AppSettings> | null): AppSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    milestones:
      Array.isArray(raw.milestones) && raw.milestones.length > 0
        ? raw.milestones
        : [...DEFAULT_MILESTONES],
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
      reminderMessage: null,
      notificationId: null,
      pacingIntervalSec: null,
      referenceAudioUri: null,
      sankalpaTargetCount: null,
      sankalpaEndDate: null,
      notes: '',
      namavaliMode: false,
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
      reminderMessage: null,
      notificationId: null,
      pacingIntervalSec: null,
      referenceAudioUri: null,
      sankalpaTargetCount: null,
      sankalpaEndDate: null,
      notes: '',
      namavaliMode: false,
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
      reminderMessage: null,
      notificationId: null,
      pacingIntervalSec: null,
      referenceAudioUri: null,
      sankalpaTargetCount: null,
      sankalpaEndDate: null,
      notes: '',
      namavaliMode: false,
    },
  ];
}
