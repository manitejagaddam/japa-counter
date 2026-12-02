/// <reference types="jest" />

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
  NativeModules: {},
  NativeEventEmitter: jest.fn(() => ({ addListener: jest.fn(() => ({ remove: jest.fn() })) })),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  Directory: jest.fn(),
  File: jest.fn(),
  Paths: { document: '/tmp/doc', cache: '/tmp/cache' },
}));

jest.mock('expo-print', () => ({
  printAsync: jest.fn(),
  printToFileAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(),
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => {}),
}));

jest.mock('expo-sensors', () => ({
  Accelerometer: {
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => '/tmp/shot.png'),
}));

import { getDailyQuote, getPresetMeta, MANTRA_LIBRARY } from '../constants/mantras';
import { COLOR_BLIND_ACCENT_COLORS, THEMES } from '../constants/themes';
import { DEFAULT_SETTINGS, sanitizeCounter, sanitizeSettings } from '../db/defaults';
import { useJapaStore } from '../store/useJapaStore';
import { buildBackupPayload, parseBackupJson } from '../utils/backup';
import {
  calculateStreaks,
  estimateSolarTimes,
  formatLocalDate,
  formatReminderTime,
  getLocalHourBucket,
  getOfflinePanchangInfo,
  getWeekStartDate,
} from '../utils/date';

describe('Mantra Library & 108 Namavali Integrity', () => {
  test('all built-in 108 Namavali presets contain exact 108 lines in en, hi, and te', () => {
    const namavalis = MANTRA_LIBRARY.filter((m) => m.category === 'namavali');
    expect(namavalis.length).toBeGreaterThanOrEqual(6);

    for (const item of namavalis) {
      expect(item.defaultBeads).toBe(108);
      for (const lang of ['en', 'hi', 'te'] as const) {
        const lines = (item.scripts[lang] ?? '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        expect(lines.length).toBe(108);
      }
    }
  });
});

describe('Defaults, Sanitization & Backup Parsing', () => {
  test('sanitizeSettings and sanitizeCounter clamp invalid fields safely', () => {
    const s = sanitizeSettings({ theme: 'amoled', milestones: [] });
    expect(s.theme).toBe('amoled');
    expect(s.milestones).toEqual(DEFAULT_SETTINGS.milestones);

    const c = sanitizeCounter({
      id: 'c-1',
      name: 'Test Mantra',
      beadsPerMala: -5,
      totalCount: -12,
      stepSize: 0,
      pacingIntervalSec: 0,
      sankalpaTargetCount: -10,
    });
    expect(c.beadsPerMala).toBe(108);
    expect(c.totalCount).toBe(0);
    expect(c.stepSize).toBe(1);
    expect(c.pacingIntervalSec).toBeNull();
    expect(c.sankalpaTargetCount).toBeNull();
  });

  test('buildBackupPayload and parseBackupJson validate backup schema', () => {
    const c = sanitizeCounter({ id: 'ctr-1', name: 'Gayatri', totalCount: 108 });
    const payload = buildBackupPayload(
      [c],
      [{ counterId: 'ctr-1', date: '2026-12-02', count: 108, malasCompleted: 1 }],
      DEFAULT_SETTINGS
    );
    const parsed = parseBackupJson(JSON.stringify(payload));
    expect(parsed.counters).toHaveLength(1);
    expect(parsed.counters[0].name).toBe('Gayatri');
    expect(parsed.dailyLogs).toHaveLength(1);

    expect(() => parseBackupJson('{"counters":[]}')).toThrow('Invalid backup structure');
  });
});

describe('Japa Store Integration', () => {
  beforeEach(async () => {
    await useJapaStore.getState().initialize();
    await useJapaStore.getState().resetAllData();
  });

  test('create, tap, pause at mala, resume, undo, reorder, and importBackup', async () => {
    const store = useJapaStore.getState();
    const created = await store.createCounter({
      name: 'Shiva',
      beadsPerMala: 3,
      pauseOnCompletion: true,
    });

    expect(useJapaStore.getState().counters.map((c) => c.id)).toContain(created.id);

    // 3 taps complete 1 mala and trigger pauseOnCompletion
    useJapaStore.getState().tapCounter(created.id);
    useJapaStore.getState().tapCounter(created.id);
    const third = useJapaStore.getState().tapCounter(created.id);

    expect(third?.malaCompletedNow).toBe(true);
    expect(useJapaStore.getState().pausedAtMalaByCounter[created.id]).toBe(true);

    // Blocked while paused
    const blockedTap = useJapaStore.getState().tapCounter(created.id);
    expect(blockedTap?.blocked).toBe(true);

    // Resume & tap again
    useJapaStore.getState().resumeFromMalaPause(created.id);
    const fourth = useJapaStore.getState().tapCounter(created.id);
    expect(fourth?.blocked).toBe(false);
    expect(fourth?.newTotalCount).toBe(4);

    // Undo reverts back to 3, and Redo restores back to 4
    const undone = useJapaStore.getState().undoLastTap(created.id);
    expect(undone).toBe(true);
    expect(useJapaStore.getState().counters.find((c) => c.id === created.id)?.totalCount).toBe(3);

    const redone = useJapaStore.getState().redoLastTap(created.id);
    expect(redone).toBe(true);
    expect(useJapaStore.getState().counters.find((c) => c.id === created.id)?.totalCount).toBe(4);

    // Duplicate, lock, hide & delete+restore undo
    const dup = await useJapaStore.getState().duplicateCounter(created.id);
    expect(dup?.name).toBe('Shiva (Copy)');
    expect(dup?.totalCount).toBe(0);

    await useJapaStore.getState().toggleLockCounter(created.id);
    expect(useJapaStore.getState().counters.find((c) => c.id === created.id)?.locked).toBe(true);

    await useJapaStore.getState().toggleHideCounter(created.id);
    expect(useJapaStore.getState().counters.find((c) => c.id === created.id)?.hidden).toBe(true);

    const beforeDeleteLogs = useJapaStore
      .getState()
      .dailyLogs.filter((l) => l.counterId === created.id);
    const beforeDeleteCounter = useJapaStore
      .getState()
      .counters.find((c) => c.id === created.id)!;
    await useJapaStore.getState().deleteCounter(created.id);
    expect(useJapaStore.getState().counters.find((c) => c.id === created.id)).toBeUndefined();
    await useJapaStore.getState().restoreDeletedCounter(beforeDeleteCounter, beforeDeleteLogs);
    expect(useJapaStore.getState().counters.find((c) => c.id === created.id)?.totalCount).toBe(4);

    // Create second counter & test reorderCounters with pin invariant
    const second = await useJapaStore.getState().createCounter({ name: 'Vishnu', pinned: true });
    await useJapaStore.getState().reorderCounters([created.id, second.id]);
    const reordered = useJapaStore.getState().counters;
    expect(reordered[0].id).toBe(created.id);
    expect(reordered[0].pinned).toBe(true);

    // Tap updates lastUsedCounterId automatically & library favorites/custom presets work
    expect(useJapaStore.getState().settings.lastUsedCounterId).toBe(created.id);

    await useJapaStore.getState().toggleFavoritePreset('om-namah-shivaya');
    expect(useJapaStore.getState().settings.favoritePresetIds).toContain('om-namah-shivaya');
    await useJapaStore.getState().toggleFavoritePreset('om-namah-shivaya');
    expect(useJapaStore.getState().settings.favoritePresetIds).not.toContain('om-namah-shivaya');

    const addedCustom = await useJapaStore.getState().addCustomPreset({
      category: 'mantra',
      deity: 'universal',
      names: { en: 'Soham', hi: 'सोऽहम्', te: 'సోహం' },
      scripts: { en: 'Soham', hi: 'सोऽहम्', te: 'సోహం' },
      transliteration: 'So Ham',
      meanings: { en: 'I am That', hi: 'मैं वही हूँ', te: 'నేను అదే' },
      color: '#21768A',
      icon: 'om',
      defaultBeads: 108,
    });
    expect(useJapaStore.getState().settings.customPresets.map((p) => p.id)).toContain(addedCustom.id);
    await useJapaStore.getState().deleteCustomPreset(addedCustom.id);
    expect(useJapaStore.getState().settings.customPresets).toHaveLength(0);

    // Theme & daily quote checks
    expect(THEMES.high_contrast.text).toBe('#FFFFFF');
    expect(COLOR_BLIND_ACCENT_COLORS.length).toBe(8);
    expect(getDailyQuote('2026-12-02').sanskrit.length).toBeGreaterThan(0);
    expect(getPresetMeta(MANTRA_LIBRARY[0]).deity).toBe('shiva');

    // Import backup restores snapshot cleanly (including sessionLogs)
    const backup = buildBackupPayload(
      [sanitizeCounter({ id: 'restored-1', name: 'Restored Japa', totalCount: 54 })],
      [{ counterId: 'restored-1', date: '2026-12-02', count: 54, malasCompleted: 0 }],
      { ...DEFAULT_SETTINGS, theme: 'amoled', streakFreezeDays: 1 },
      [
        {
          id: 'ses-1',
          counterId: 'restored-1',
          date: '2026-12-02',
          startedAt: '2026-12-02T06:00:00',
          endedAt: '2026-12-02T06:10:00',
          durationSec: 600,
          count: 54,
          malasCompleted: 0,
          mood: 'peaceful',
          note: 'Calm dawn sitting',
        },
      ]
    );
    const importedCount = await useJapaStore.getState().importBackup(backup);
    expect(importedCount).toBe(1);
    expect(useJapaStore.getState().counters[0].name).toBe('Restored Japa');
    expect(useJapaStore.getState().settings.theme).toBe('amoled');
    expect(useJapaStore.getState().settings.streakFreezeDays).toBe(1);
    expect(useJapaStore.getState().sessionLogs).toHaveLength(1);
  });

  test('Batch 3: streak freeze math, hour buckets, finishSessionLog, and manual daily log CRUD', async () => {
    // Streak freeze allowance preserves streak across 1 missed gap day
    const strict = calculateStreaks(['2026-11-29', '2026-12-01', '2026-12-02'], '2026-12-02', 0);
    expect(strict.currentStreak).toBe(2);
    const forgiven = calculateStreaks(['2026-11-29', '2026-12-01', '2026-12-02'], '2026-12-02', 1);
    expect(forgiven.currentStreak).toBe(3);
    expect(forgiven.bestStreak).toBe(3);

    // Local time-of-day bucketing
    const morning = new Date(2026, 11, 2, 7, 30, 0).toISOString();
    const evening = new Date(2026, 11, 2, 19, 15, 0).toISOString();
    expect(getLocalHourBucket(morning)).toBe('morning');
    expect(getLocalHourBucket(evening)).toBe('evening');

    // Finish session & manual past-day edit/delete
    const c = await useJapaStore.getState().createCounter({
      name: 'Surya Mantra',
      weeklyGoalMalas: 7,
      monthlyGoalMalas: 30,
      anushthanDays: 11,
      anushthanStartDate: '2026-12-01',
      dedicationText: 'For clarity',
    });
    expect(c.anushthanDays).toBe(11);
    expect(c.dedicationText).toBe('For clarity');

    useJapaStore.getState().tapCounter(c.id);
    const loggedSession = await useJapaStore.getState().finishSessionLog({
      counterId: c.id,
      startedAt: morning,
      durationSec: 120,
      count: 1,
      mood: 'focused',
      note: 'Morning focus',
    });
    expect(loggedSession?.mood).toBe('focused');
    expect(useJapaStore.getState().sessionLogs.map((s) => s.id)).toContain(loggedSession?.id);

    // Add missed past day and verify totalCount syncs accurately
    await useJapaStore.getState().saveManualDailyLog(c.id, '2026-11-30', 108);
    expect(useJapaStore.getState().counters.find((item) => item.id === c.id)?.totalCount).toBe(109);
    await useJapaStore.getState().deletePastDailyLog(c.id, '2026-11-30');
    expect(useJapaStore.getState().counters.find((item) => item.id === c.id)?.totalCount).toBe(1);
  });

  test('Batch 4: rollover hour, 12h/24h formatting, firstDayOfWeek, offline panchang & resetSettingsOnly', async () => {
    // Late-night rollover hour shifts 02:30 AM back to previous calendar day
    const lateNight = new Date(2026, 11, 2, 2, 30, 0);
    expect(formatLocalDate(lateNight, 0)).toBe('2026-12-02');
    expect(formatLocalDate(lateNight, 4)).toBe('2026-12-01');

    // Time formatting & week start day
    expect(formatReminderTime('19:05', false)).toBe('7:05 PM');
    expect(formatReminderTime('19:05', true)).toBe('19:05');
    expect(getWeekStartDate('2026-12-02', 1)).toBe('2026-11-30'); // Wednesday -> Monday
    expect(getWeekStartDate('2026-12-02', 0)).toBe('2026-11-29'); // Wednesday -> Sunday

    // Offline Panchang lunar computation returns valid paksha & tithi
    const p = getOfflinePanchangInfo(new Date(2026, 11, 2, 12, 0, 0));
    expect(['Shukla', 'Krishna']).toContain(p.paksha);
    expect(p.tithiNumber).toBeGreaterThanOrEqual(1);
    expect(p.tithiNumber).toBeLessThanOrEqual(15);

    // resetSettingsOnly restores defaults without deleting counters
    const kept = await useJapaStore.getState().createCounter({ name: 'Preserved Counter' });
    await useJapaStore.getState().updateSettings({
      theme: 'high_contrast',
      dayRolloverHour: 4,
      timeFormat: '24h',
    });
    expect(useJapaStore.getState().settings.theme).toBe('high_contrast');
    await useJapaStore.getState().resetSettingsOnly();
    expect(useJapaStore.getState().settings.theme).toBe('saffron');
    expect(useJapaStore.getState().settings.dayRolloverHour).toBe(0);
    expect(useJapaStore.getState().counters.map((x) => x.id)).toContain(kept.id);
  });

  test('Batch 5: timezone offset, solar times, and final settings sanitization', async () => {
    // Manual UTC offset shifts midnight UTC cleanly to IST (+330 min = +5:30)
    const utcMoment = new Date(Date.UTC(2026, 11, 2, 20, 0, 0)); // Dec 2 20:00 UTC -> Dec 3 01:30 IST
    expect(formatLocalDate(utcMoment, 0, 0)).toBe('2026-12-02');
    expect(formatLocalDate(utcMoment, 0, 330)).toBe('2026-12-03');
    expect(formatLocalDate(utcMoment, 4, 330)).toBe('2026-12-02'); // 01:30 AM before 4 AM rollover

    // Solar times estimation produces valid HH:MM strings
    const solar = estimateSolarTimes(new Date(2026, 11, 2, 12, 0, 0));
    expect(solar.brahmaMuhurta).toMatch(/^\d{2}:\d{2}$/);
    expect(solar.sunrise).toMatch(/^\d{2}:\d{2}$/);
    expect(solar.sunset).toMatch(/^\d{2}:\d{2}$/);

    // Final settings sanitize bounds cleanly
    const clean = sanitizeSettings({
      shakeAction: 'count',
      tapButtonShape: 'orb',
      timezoneOffsetMin: 330,
      reminderSoundEnabled: false,
      streakReminderEnabled: true,
      persistentSessionNotification: true,
      quietRespectDnd: true,
    });
    expect(clean.shakeAction).toBe('count');
    expect(clean.tapButtonShape).toBe('orb');
    expect(clean.timezoneOffsetMin).toBe(330);
    expect(clean.reminderSoundEnabled).toBe(false);
    expect(clean.streakReminderEnabled).toBe(true);
    expect(clean.persistentSessionNotification).toBe(true);
    expect(clean.quietRespectDnd).toBe(true);
  });
});
