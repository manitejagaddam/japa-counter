import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  deleteCounterById,
  deleteDailyLogEntry,
  importBackupPayload,
  loadAllData,
  persistCountBatch,
  resetAllDatabaseData,
  saveCounter,
  saveSessionLog,
  saveSettings,
  updateCounterOrders,
  upsertManualDailyLog,
} from '@/db/database';
import { sanitizeWeekdays } from '@/db/defaults';
import {
  AppSettings,
  BackupPayload,
  Counter,
  CounterInput,
  DailyLog,
  MantraPreset,
  SessionLog,
  SessionMood,
} from '@/types/japa';
import { runDailyAutoBackup } from '@/utils/backup';
import {
  applyResetCurrentMala,
  applyTapIncrement,
  applyUndo,
  normalizeBeadsPerMala,
  normalizeStepSize,
  TapIncrementResult,
} from '@/utils/counting';
import { calculateStreaks, formatLocalDate } from '@/utils/date';
import { syncAndroidWidgetAndTile } from '@/utils/nativeAddons';
import {
  cancelAllReminders,
  cancelCounterReminder,
  scheduleCounterReminder,
  syncSpecialPracticeNotifications,
} from '@/utils/notifications';

const dirtyCounterIds = new Set<string>();
const dirtyLogKeys = new Set<string>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistChain: Promise<void> = Promise.resolve();

function makeId(): string {
  return `ctr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function pushWidgetSnapshot(counters: Counter[], dailyLogs: DailyLog[], todayDate: string) {
  const active = sortCounters(counters).filter((c) => !c.archived);
  const primary = active[0];
  if (!primary) {
    syncAndroidWidgetAndTile({
      counterId: '',
      counterName: 'Japa Counter',
      mantraText: 'ॐ नमः शिवाय',
      todayCount: 0,
      todayMalas: 0,
      beadsPerMala: 108,
      streak: 0,
    });
    return;
  }
  const todayCount =
    dailyLogs.find((l) => l.counterId === primary.id && l.date === todayDate)?.count ?? 0;
  const todayMalas = Math.floor(todayCount / Math.max(1, primary.beadsPerMala));
  const activeDates = dailyLogs
    .filter((l) => l.counterId === primary.id && l.count > 0)
    .map((l) => l.date);
  const { currentStreak } = calculateStreaks(activeDates, todayDate);

  syncAndroidWidgetAndTile({
    counterId: primary.id,
    counterName: primary.name,
    mantraText: primary.mantraText || primary.name,
    todayCount,
    todayMalas,
    beadsPerMala: primary.beadsPerMala,
    streak: currentStreak,
  });
}

function logKey(counterId: string, date: string): string {
  return `${counterId}::${date}`;
}

function sortCounters(list: Counter[]): Counter[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export interface JapaStoreState {
  initialized: boolean;
  counters: Counter[];
  dailyLogs: DailyLog[];
  sessionLogs: SessionLog[];
  settings: AppSettings;
  todayDate: string;
  undoStackByCounter: Record<string, number[]>;
  redoStackByCounter: Record<string, number[]>;
  pausedAtMalaByCounter: Record<string, boolean>;

  initialize: () => Promise<void>;
  refreshTodayDate: () => void;
  flushPendingWrites: () => Promise<void>;

  tapCounter: (counterId: string, customStep?: number) => TapIncrementResult | null;
  resumeFromMalaPause: (counterId: string) => void;
  undoLastTap: (counterId: string) => boolean;
  redoLastTap: (counterId: string) => boolean;
  resetCurrentMala: (counterId: string) => void;
  resetCounterTotal: (counterId: string) => void;
  setCounterTotalCount: (counterId: string, exactTotal: number) => void;
  adjustCounterCount: (counterId: string, delta: number) => void;

  createCounter: (input: CounterInput) => Promise<Counter>;
  duplicateCounter: (id: string) => Promise<Counter | null>;
  updateCounter: (id: string, patch: Partial<CounterInput> & { archived?: boolean }) => Promise<void>;
  deleteCounter: (id: string) => Promise<void>;
  restoreDeletedCounter: (counter: Counter, logs: DailyLog[]) => Promise<void>;
  togglePinCounter: (id: string) => Promise<void>;
  toggleLockCounter: (id: string) => Promise<void>;
  toggleHideCounter: (id: string) => Promise<void>;
  toggleArchiveCounter: (id: string) => Promise<void>;
  reorderCounters: (orderedActiveIds: string[]) => Promise<void>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetSettingsOnly: () => Promise<void>;
  finishSessionLog: (input: {
    counterId: string;
    startedAt: string;
    durationSec: number;
    count: number;
    mood?: SessionMood | null;
    note?: string;
  }) => Promise<SessionLog | null>;
  saveManualDailyLog: (counterId: string, date: string, count: number) => Promise<void>;
  deletePastDailyLog: (counterId: string, date: string) => Promise<void>;
  toggleFavoritePreset: (presetId: string) => Promise<void>;
  addCustomPreset: (preset: Omit<MantraPreset, 'id' | 'isCustom'>) => Promise<MantraPreset>;
  deleteCustomPreset: (presetId: string) => Promise<void>;
  importBackup: (payload: BackupPayload) => Promise<number>;
  resetAllData: () => Promise<void>;
}

export const useJapaStore = create<JapaStoreState>((set, get) => {
  const schedulePersist = () => {
    if (persistTimer) {
      clearTimeout(persistTimer);
    }
    persistTimer = setTimeout(() => {
      persistTimer = null;
      void get().flushPendingWrites();
    }, 180);
  };

  return {
    initialized: false,
    counters: [],
    dailyLogs: [],
    sessionLogs: [],
    settings: { ...DEFAULT_SETTINGS },
    todayDate: formatLocalDate(),
    undoStackByCounter: {},
    redoStackByCounter: {},
    pausedAtMalaByCounter: {},

    initialize: async () => {
      if (get().initialized) return;
      const { counters, dailyLogs, sessionLogs = [], settings } = await loadAllData();
      const todayDate = formatLocalDate(
        new Date(),
        settings.dayRolloverHour ?? 0,
        settings.timezoneOffsetMin ?? null
      );
      set({
        initialized: true,
        counters: sortCounters(counters),
        dailyLogs,
        sessionLogs,
        settings,
        todayDate,
      });
      pushWidgetSnapshot(counters, dailyLogs, todayDate);
      void runDailyAutoBackup(counters, dailyLogs, settings, sessionLogs)
        .then((backupDate) => {
          if (backupDate) {
            return get().updateSettings({ lastAutoBackupDate: backupDate });
          }
        })
        .catch(() => {
          // Ignore non-fatal auto-backup errors on startup
        });
    },

    refreshTodayDate: () => {
      const state = get();
      const current = formatLocalDate(
        new Date(),
        state.settings.dayRolloverHour ?? 0,
        state.settings.timezoneOffsetMin ?? null
      );
      if (state.todayDate !== current) {
        set({ todayDate: current });
        pushWidgetSnapshot(state.counters, state.dailyLogs, current);
      }
    },

    flushPendingWrites: async () => {
      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      persistChain = persistChain
        .catch(() => {})
        .then(async () => {
          if (dirtyCounterIds.size === 0 && dirtyLogKeys.size === 0) return;

          const state = get();
          const counterUpdates: { id: string; totalCount: number; updatedAt: string }[] = [];
          for (const id of dirtyCounterIds) {
            const c = state.counters.find((item) => item.id === id);
            if (c) {
              counterUpdates.push({ id: c.id, totalCount: c.totalCount, updatedAt: c.updatedAt });
            }
          }

          const logUpdates: DailyLog[] = [];
          for (const key of dirtyLogKeys) {
            const [counterId, date] = key.split('::');
            const log = state.dailyLogs.find((l) => l.counterId === counterId && l.date === date);
            if (log) {
              logUpdates.push(log);
            }
          }

          dirtyCounterIds.clear();
          dirtyLogKeys.clear();

          await persistCountBatch(counterUpdates, logUpdates);
          pushWidgetSnapshot(state.counters, state.dailyLogs, state.todayDate);
        });
      await persistChain;
    },

    tapCounter: (counterId, customStep) => {
      const state = get();
      const counterIndex = state.counters.findIndex((c) => c.id === counterId);
      if (counterIndex === -1) return null;

      const counter = state.counters[counterIndex];
      const localToday = formatLocalDate(
        new Date(),
        state.settings.dayRolloverHour ?? 0,
        state.settings.timezoneOffsetMin ?? null
      );
      const existingLog = state.dailyLogs.find(
        (l) => l.counterId === counterId && l.date === localToday
      );
      const isPausedAtMala = Boolean(state.pausedAtMalaByCounter[counterId]);

      const result = applyTapIncrement({
        totalCount: counter.totalCount,
        beadsPerMala: counter.beadsPerMala,
        stepSize: customStep ?? counter.stepSize,
        stopAtTarget: counter.stopAtTarget,
        isPausedAtMala,
        dailyLogCount: existingLog?.count ?? 0,
        dailyLogMalas: existingLog?.malasCompleted ?? 0,
        milestones: state.settings.milestones,
      });

      if (result.blocked) {
        return result;
      }

      const nowIso = new Date().toISOString();
      const updatedCounter: Counter = {
        ...counter,
        totalCount: result.newTotalCount,
        updatedAt: nowIso,
      };

      const nextCounters = [...state.counters];
      nextCounters[counterIndex] = updatedCounter;

      const nextLogs = [...state.dailyLogs];
      const existingLogIdx = nextLogs.findIndex(
        (l) => l.counterId === counterId && l.date === localToday
      );
      const updatedLog: DailyLog = {
        counterId,
        date: localToday,
        count: result.newDailyLogCount,
        malasCompleted: result.newDailyLogMalas,
      };
      if (existingLogIdx >= 0) {
        nextLogs[existingLogIdx] = updatedLog;
      } else {
        nextLogs.unshift(updatedLog);
      }

      const prevStack = state.undoStackByCounter[counterId] ?? [];
      const nextStack = [...prevStack.slice(-49), result.actualDelta];

      const shouldPause =
        result.malaCompletedNow && (counter.pauseOnCompletion || counter.stopAtTarget);
      const lastUsedChanged = state.settings.lastUsedCounterId !== counterId;
      const nextSettings = lastUsedChanged
        ? { ...state.settings, lastUsedCounterId: counterId }
        : state.settings;

      set({
        counters: nextCounters,
        dailyLogs: nextLogs,
        todayDate: localToday,
        settings: nextSettings,
        undoStackByCounter: {
          ...state.undoStackByCounter,
          [counterId]: nextStack,
        },
        redoStackByCounter: {
          ...state.redoStackByCounter,
          [counterId]: [],
        },
        pausedAtMalaByCounter: shouldPause
          ? { ...state.pausedAtMalaByCounter, [counterId]: true }
          : state.pausedAtMalaByCounter,
      });

      if (lastUsedChanged) {
        void saveSettings(nextSettings);
      }

      dirtyCounterIds.add(counterId);
      dirtyLogKeys.add(logKey(counterId, localToday));
      schedulePersist();

      return result;
    },

    resumeFromMalaPause: (counterId) => {
      set((state) => ({
        pausedAtMalaByCounter: {
          ...state.pausedAtMalaByCounter,
          [counterId]: false,
        },
      }));
    },

    undoLastTap: (counterId) => {
      const state = get();
      const counterIdx = state.counters.findIndex((c) => c.id === counterId);
      if (counterIdx === -1) return false;

      const stack = state.undoStackByCounter[counterId] ?? [];
      if (stack.length === 0) return false;

      const lastDelta = stack[stack.length - 1];
      const counter = state.counters[counterIdx];
      const localToday = formatLocalDate(
        new Date(),
        state.settings.dayRolloverHour ?? 0,
        state.settings.timezoneOffsetMin ?? null
      );
      const existingLogIdx = state.dailyLogs.findIndex(
        (l) => l.counterId === counterId && l.date === localToday
      );
      const existingLog = existingLogIdx >= 0 ? state.dailyLogs[existingLogIdx] : null;

      const undoRes = applyUndo({
        totalCount: counter.totalCount,
        beadsPerMala: counter.beadsPerMala,
        lastDelta,
        dailyLogCount: existingLog?.count ?? 0,
        dailyLogMalas: existingLog?.malasCompleted ?? 0,
      });

      const nextCounters = [...state.counters];
      nextCounters[counterIdx] = {
        ...counter,
        totalCount: undoRes.newTotalCount,
        updatedAt: new Date().toISOString(),
      };

      const nextLogs = [...state.dailyLogs];
      if (existingLogIdx >= 0) {
        nextLogs[existingLogIdx] = {
          counterId,
          date: localToday,
          count: undoRes.newDailyLogCount,
          malasCompleted: undoRes.newDailyLogMalas,
        };
        dirtyLogKeys.add(logKey(counterId, localToday));
      }

      const prevRedo = state.redoStackByCounter[counterId] ?? [];
      set({
        counters: nextCounters,
        dailyLogs: nextLogs,
        undoStackByCounter: {
          ...state.undoStackByCounter,
          [counterId]: stack.slice(0, -1),
        },
        redoStackByCounter: {
          ...state.redoStackByCounter,
          [counterId]: [...prevRedo.slice(-49), lastDelta],
        },
        pausedAtMalaByCounter: {
          ...state.pausedAtMalaByCounter,
          [counterId]: false,
        },
      });

      dirtyCounterIds.add(counterId);
      schedulePersist();
      return true;
    },

    redoLastTap: (counterId) => {
      const state = get();
      const counterIdx = state.counters.findIndex((c) => c.id === counterId);
      if (counterIdx === -1) return false;

      const redoStack = state.redoStackByCounter[counterId] ?? [];
      if (redoStack.length === 0) return false;

      const nextDelta = redoStack[redoStack.length - 1];
      const nextRedoStack = redoStack.slice(0, -1);

      const counter = state.counters[counterIdx];
      const localToday = formatLocalDate(
        new Date(),
        state.settings.dayRolloverHour ?? 0,
        state.settings.timezoneOffsetMin ?? null
      );
      const existingLogIdx = state.dailyLogs.findIndex(
        (l) => l.counterId === counterId && l.date === localToday
      );
      const existingLog = existingLogIdx >= 0 ? state.dailyLogs[existingLogIdx] : null;

      const res = applyTapIncrement({
        totalCount: counter.totalCount,
        beadsPerMala: counter.beadsPerMala,
        stepSize: nextDelta,
        stopAtTarget: counter.stopAtTarget,
        isPausedAtMala: false,
        dailyLogCount: existingLog?.count ?? 0,
        dailyLogMalas: existingLog?.malasCompleted ?? 0,
        milestones: state.settings.milestones,
      });

      if (res.blocked) return false;

      const nextCounters = [...state.counters];
      nextCounters[counterIdx] = {
        ...counter,
        totalCount: res.newTotalCount,
        updatedAt: new Date().toISOString(),
      };

      const nextLogs = [...state.dailyLogs];
      const updatedLog: DailyLog = {
        counterId,
        date: localToday,
        count: res.newDailyLogCount,
        malasCompleted: res.newDailyLogMalas,
      };
      if (existingLogIdx >= 0) {
        nextLogs[existingLogIdx] = updatedLog;
      } else {
        nextLogs.unshift(updatedLog);
      }

      const prevUndo = state.undoStackByCounter[counterId] ?? [];
      set({
        counters: nextCounters,
        dailyLogs: nextLogs,
        todayDate: localToday,
        undoStackByCounter: {
          ...state.undoStackByCounter,
          [counterId]: [...prevUndo.slice(-49), res.actualDelta],
        },
        redoStackByCounter: {
          ...state.redoStackByCounter,
          [counterId]: nextRedoStack,
        },
      });

      dirtyCounterIds.add(counterId);
      dirtyLogKeys.add(logKey(counterId, localToday));
      schedulePersist();
      return true;
    },

    resetCurrentMala: (counterId) => {
      const state = get();
      const counterIdx = state.counters.findIndex((c) => c.id === counterId);
      if (counterIdx === -1) return;

      const counter = state.counters[counterIdx];
      const localToday = formatLocalDate(
        new Date(),
        state.settings.dayRolloverHour ?? 0,
        state.settings.timezoneOffsetMin ?? null
      );
      const existingLogIdx = state.dailyLogs.findIndex(
        (l) => l.counterId === counterId && l.date === localToday
      );
      const existingLog = existingLogIdx >= 0 ? state.dailyLogs[existingLogIdx] : null;

      const res = applyResetCurrentMala(
        counter.totalCount,
        counter.beadsPerMala,
        existingLog?.count ?? 0
      );

      const nextCounters = [...state.counters];
      nextCounters[counterIdx] = {
        ...counter,
        totalCount: res.newTotalCount,
        updatedAt: new Date().toISOString(),
      };

      const nextLogs = [...state.dailyLogs];
      if (existingLogIdx >= 0) {
        nextLogs[existingLogIdx] = {
          ...nextLogs[existingLogIdx],
          count: res.newDailyLogCount,
        };
        dirtyLogKeys.add(logKey(counterId, localToday));
      }

      set({
        counters: nextCounters,
        dailyLogs: nextLogs,
        pausedAtMalaByCounter: {
          ...state.pausedAtMalaByCounter,
          [counterId]: false,
        },
      });

      dirtyCounterIds.add(counterId);
      schedulePersist();
    },

    resetCounterTotal: (counterId) => {
      const state = get();
      const counterIdx = state.counters.findIndex((c) => c.id === counterId);
      if (counterIdx === -1) return;

      const counter = state.counters[counterIdx];
      const nextCounters = [...state.counters];
      nextCounters[counterIdx] = {
        ...counter,
        totalCount: 0,
        updatedAt: new Date().toISOString(),
      };

      set({
        counters: nextCounters,
        undoStackByCounter: {
          ...state.undoStackByCounter,
          [counterId]: [],
        },
        pausedAtMalaByCounter: {
          ...state.pausedAtMalaByCounter,
          [counterId]: false,
        },
      });

      dirtyCounterIds.add(counterId);
      schedulePersist();
    },

    setCounterTotalCount: (counterId, exactTotal) => {
      const state = get();
      const counterIdx = state.counters.findIndex((c) => c.id === counterId);
      if (counterIdx === -1) return;

      const safeTotal = Math.max(0, Math.floor(exactTotal));
      const counter = state.counters[counterIdx];
      const nextCounters = [...state.counters];
      nextCounters[counterIdx] = {
        ...counter,
        totalCount: safeTotal,
        updatedAt: new Date().toISOString(),
      };

      set({
        counters: nextCounters,
        pausedAtMalaByCounter: {
          ...state.pausedAtMalaByCounter,
          [counterId]: false,
        },
      });

      dirtyCounterIds.add(counterId);
      schedulePersist();
    },

    adjustCounterCount: (counterId, delta) => {
      if (delta === 0) return;
      if (delta > 0) {
        get().tapCounter(counterId, delta);
        return;
      }
      const state = get();
      const counterIdx = state.counters.findIndex((c) => c.id === counterId);
      if (counterIdx === -1) return;

      const counter = state.counters[counterIdx];
      const localToday = formatLocalDate(
        new Date(),
        state.settings.dayRolloverHour ?? 0,
        state.settings.timezoneOffsetMin ?? null
      );
      const existingLogIdx = state.dailyLogs.findIndex(
        (l) => l.counterId === counterId && l.date === localToday
      );
      const existingLog = existingLogIdx >= 0 ? state.dailyLogs[existingLogIdx] : null;

      const undoRes = applyUndo({
        totalCount: counter.totalCount,
        beadsPerMala: counter.beadsPerMala,
        lastDelta: Math.abs(delta),
        dailyLogCount: existingLog?.count ?? 0,
        dailyLogMalas: existingLog?.malasCompleted ?? 0,
      });

      const nextCounters = [...state.counters];
      nextCounters[counterIdx] = {
        ...counter,
        totalCount: undoRes.newTotalCount,
        updatedAt: new Date().toISOString(),
      };

      const nextLogs = [...state.dailyLogs];
      if (existingLogIdx >= 0) {
        nextLogs[existingLogIdx] = {
          counterId,
          date: localToday,
          count: undoRes.newDailyLogCount,
          malasCompleted: undoRes.newDailyLogMalas,
        };
        dirtyLogKeys.add(logKey(counterId, localToday));
      }

      set({
        counters: nextCounters,
        dailyLogs: nextLogs,
        pausedAtMalaByCounter: {
          ...state.pausedAtMalaByCounter,
          [counterId]: false,
        },
      });

      dirtyCounterIds.add(counterId);
      schedulePersist();
    },

    createCounter: async (input) => {
      await get().flushPendingWrites();
      const now = new Date().toISOString();
      const existing = get().counters;
      const maxOrder = existing.reduce((max, c) => Math.max(max, c.sortOrder), -1);

      let counter: Counter = {
        id: makeId(),
        name: input.name.trim(),
        mantraText: input.mantraText?.trim() ?? '',
        transliteration: input.transliteration?.trim() ?? '',
        meaning: input.meaning?.trim() ?? '',
        beadsPerMala: normalizeBeadsPerMala(input.beadsPerMala ?? 108),
        totalCount: Math.max(0, Math.floor(input.totalCount ?? 0)),
        dailyGoalMalas: input.dailyGoalMalas ?? null,
        color: input.color ?? '#C26D27',
        icon: input.icon ?? 'om',
        pinned: Boolean(input.pinned),
        archived: false,
        sortOrder: maxOrder + 1,
        createdAt: now,
        updatedAt: now,
        hapticsEnabled: input.hapticsEnabled ?? true,
        soundEnabled: input.soundEnabled ?? true,
        bellOnCompletion: input.bellOnCompletion ?? true,
        stepSize: normalizeStepSize(input.stepSize ?? 1),
        stopAtTarget: input.stopAtTarget ?? false,
        pauseOnCompletion: input.pauseOnCompletion ?? false,
        reminderEnabled: input.reminderEnabled ?? false,
        reminderTime: input.reminderTime ?? '07:00',
        reminderWeekdays: sanitizeWeekdays(input.reminderWeekdays),
        secondaryReminderTime: input.secondaryReminderTime ?? null,
        reminderMessage: input.reminderMessage?.trim() || null,
        notificationId: null,
        pacingIntervalSec:
          input.pacingIntervalSec && input.pacingIntervalSec >= 1
            ? Math.floor(input.pacingIntervalSec)
            : null,
        referenceAudioUri: input.referenceAudioUri ?? null,
        sankalpaTargetCount:
          input.sankalpaTargetCount && input.sankalpaTargetCount >= 1
            ? Math.floor(input.sankalpaTargetCount)
            : null,
        sankalpaEndDate: input.sankalpaEndDate?.trim() || null,
        notes: input.notes?.trim() ?? '',
        namavaliMode: Boolean(input.namavaliMode),
        category: input.category ?? 'universal',
        locked: Boolean(input.locked),
        hidden: Boolean(input.hidden),
        sittingTargetMalas:
          input.sittingTargetMalas && input.sittingTargetMalas >= 1
            ? Math.floor(input.sittingTargetMalas)
            : null,
        completionMessage: input.completionMessage?.trim() || null,
        autoCountEnabled: Boolean(input.autoCountEnabled),
        backgroundTint: input.backgroundTint ?? 'none',
        weeklyGoalMalas:
          input.weeklyGoalMalas && input.weeklyGoalMalas >= 1
            ? Math.floor(input.weeklyGoalMalas)
            : null,
        monthlyGoalMalas:
          input.monthlyGoalMalas && input.monthlyGoalMalas >= 1
            ? Math.floor(input.monthlyGoalMalas)
            : null,
        anushthanDays:
          input.anushthanDays && input.anushthanDays >= 1
            ? Math.floor(input.anushthanDays)
            : null,
        anushthanStartDate: input.anushthanStartDate?.trim() || null,
        dedicationText: input.dedicationText?.trim() || null,
      };

      if (counter.reminderEnabled) {
        const notifId = await scheduleCounterReminder(
          counter,
          get().settings.reminderSoundEnabled !== false
        );
        counter = { ...counter, notificationId: notifId };
      }

      await saveCounter(counter);
      set((state) => ({
        counters: sortCounters([...state.counters, counter]),
      }));

      return counter;
    },

    duplicateCounter: async (id) => {
      const source = get().counters.find((c) => c.id === id);
      if (!source) return null;
      return get().createCounter({
        name: `${source.name} (Copy)`,
        mantraText: source.mantraText,
        transliteration: source.transliteration,
        meaning: source.meaning,
        beadsPerMala: source.beadsPerMala,
        totalCount: 0,
        dailyGoalMalas: source.dailyGoalMalas,
        color: source.color,
        icon: source.icon,
        pinned: false,
        hapticsEnabled: source.hapticsEnabled,
        soundEnabled: source.soundEnabled,
        bellOnCompletion: source.bellOnCompletion,
        stepSize: source.stepSize,
        stopAtTarget: source.stopAtTarget,
        pauseOnCompletion: source.pauseOnCompletion,
        reminderEnabled: false,
        reminderTime: source.reminderTime,
        reminderWeekdays: source.reminderWeekdays,
        secondaryReminderTime: source.secondaryReminderTime,
        reminderMessage: source.reminderMessage,
        pacingIntervalSec: source.pacingIntervalSec,
        referenceAudioUri: source.referenceAudioUri,
        sankalpaTargetCount: source.sankalpaTargetCount,
        sankalpaEndDate: source.sankalpaEndDate,
        notes: source.notes,
        namavaliMode: source.namavaliMode,
        category: source.category,
        locked: false,
        hidden: source.hidden,
        sittingTargetMalas: source.sittingTargetMalas,
        completionMessage: source.completionMessage,
        autoCountEnabled: source.autoCountEnabled,
        backgroundTint: source.backgroundTint ?? 'none',
        weeklyGoalMalas: source.weeklyGoalMalas,
        monthlyGoalMalas: source.monthlyGoalMalas,
        anushthanDays: source.anushthanDays,
        anushthanStartDate: source.anushthanStartDate,
        dedicationText: source.dedicationText,
      });
    },

    updateCounter: async (id, patch) => {
      await get().flushPendingWrites();
      const existing = get().counters.find((c) => c.id === id);
      if (!existing) return;

      let updated: Counter = {
        ...existing,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        mantraText: patch.mantraText !== undefined ? patch.mantraText.trim() : existing.mantraText,
        transliteration:
          patch.transliteration !== undefined
            ? patch.transliteration.trim()
            : existing.transliteration,
        meaning: patch.meaning !== undefined ? patch.meaning.trim() : existing.meaning,
        beadsPerMala:
          patch.beadsPerMala !== undefined
            ? normalizeBeadsPerMala(patch.beadsPerMala)
            : existing.beadsPerMala,
        totalCount:
          patch.totalCount !== undefined
            ? Math.max(0, Math.floor(patch.totalCount))
            : existing.totalCount,
        dailyGoalMalas:
          patch.dailyGoalMalas !== undefined ? patch.dailyGoalMalas : existing.dailyGoalMalas,
        color: patch.color ?? existing.color,
        icon: patch.icon ?? existing.icon,
        pinned: patch.pinned !== undefined ? patch.pinned : existing.pinned,
        archived: patch.archived !== undefined ? patch.archived : existing.archived,
        hapticsEnabled:
          patch.hapticsEnabled !== undefined ? patch.hapticsEnabled : existing.hapticsEnabled,
        soundEnabled: patch.soundEnabled !== undefined ? patch.soundEnabled : existing.soundEnabled,
        bellOnCompletion:
          patch.bellOnCompletion !== undefined
            ? patch.bellOnCompletion
            : existing.bellOnCompletion,
        stepSize:
          patch.stepSize !== undefined ? normalizeStepSize(patch.stepSize) : existing.stepSize,
        stopAtTarget: patch.stopAtTarget !== undefined ? patch.stopAtTarget : existing.stopAtTarget,
        pauseOnCompletion:
          patch.pauseOnCompletion !== undefined
            ? patch.pauseOnCompletion
            : existing.pauseOnCompletion,
        reminderEnabled:
          patch.reminderEnabled !== undefined ? patch.reminderEnabled : existing.reminderEnabled,
        reminderTime:
          patch.reminderTime !== undefined ? patch.reminderTime : existing.reminderTime,
        reminderWeekdays:
          patch.reminderWeekdays !== undefined
            ? sanitizeWeekdays(patch.reminderWeekdays)
            : existing.reminderWeekdays,
        secondaryReminderTime:
          patch.secondaryReminderTime !== undefined
            ? patch.secondaryReminderTime
            : existing.secondaryReminderTime,
        reminderMessage:
          patch.reminderMessage !== undefined
            ? patch.reminderMessage?.trim() || null
            : existing.reminderMessage,
        pacingIntervalSec:
          patch.pacingIntervalSec !== undefined
            ? patch.pacingIntervalSec && patch.pacingIntervalSec >= 1
              ? Math.floor(patch.pacingIntervalSec)
              : null
            : existing.pacingIntervalSec,
        referenceAudioUri:
          patch.referenceAudioUri !== undefined
            ? patch.referenceAudioUri
            : existing.referenceAudioUri,
        sankalpaTargetCount:
          patch.sankalpaTargetCount !== undefined
            ? patch.sankalpaTargetCount && patch.sankalpaTargetCount >= 1
              ? Math.floor(patch.sankalpaTargetCount)
              : null
            : existing.sankalpaTargetCount,
        sankalpaEndDate:
          patch.sankalpaEndDate !== undefined
            ? patch.sankalpaEndDate?.trim() || null
            : existing.sankalpaEndDate,
        notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        namavaliMode:
          patch.namavaliMode !== undefined ? patch.namavaliMode : existing.namavaliMode,
        category: patch.category !== undefined ? patch.category : existing.category,
        locked: patch.locked !== undefined ? patch.locked : existing.locked,
        hidden: patch.hidden !== undefined ? patch.hidden : existing.hidden,
        sittingTargetMalas:
          patch.sittingTargetMalas !== undefined
            ? patch.sittingTargetMalas && patch.sittingTargetMalas >= 1
              ? Math.floor(patch.sittingTargetMalas)
              : null
            : existing.sittingTargetMalas,
        completionMessage:
          patch.completionMessage !== undefined
            ? patch.completionMessage?.trim() || null
            : existing.completionMessage,
        autoCountEnabled:
          patch.autoCountEnabled !== undefined ? patch.autoCountEnabled : existing.autoCountEnabled,
        backgroundTint:
          patch.backgroundTint !== undefined ? patch.backgroundTint : existing.backgroundTint,
        weeklyGoalMalas:
          patch.weeklyGoalMalas !== undefined
            ? patch.weeklyGoalMalas && patch.weeklyGoalMalas >= 1
              ? Math.floor(patch.weeklyGoalMalas)
              : null
            : existing.weeklyGoalMalas,
        monthlyGoalMalas:
          patch.monthlyGoalMalas !== undefined
            ? patch.monthlyGoalMalas && patch.monthlyGoalMalas >= 1
              ? Math.floor(patch.monthlyGoalMalas)
              : null
            : existing.monthlyGoalMalas,
        anushthanDays:
          patch.anushthanDays !== undefined
            ? patch.anushthanDays && patch.anushthanDays >= 1
              ? Math.floor(patch.anushthanDays)
              : null
            : existing.anushthanDays,
        anushthanStartDate:
          patch.anushthanStartDate !== undefined
            ? patch.anushthanStartDate?.trim() || null
            : existing.anushthanStartDate,
        dedicationText:
          patch.dedicationText !== undefined
            ? patch.dedicationText?.trim() || null
            : existing.dedicationText,
        updatedAt: new Date().toISOString(),
      };

      const notifId = await scheduleCounterReminder(
        updated,
        get().settings.reminderSoundEnabled !== false
      );
      updated = { ...updated, notificationId: notifId };

      await saveCounter(updated);
      set((state) => ({
        counters: sortCounters(state.counters.map((c) => (c.id === id ? updated : c))),
      }));
    },

    deleteCounter: async (id) => {
      await get().flushPendingWrites();
      const target = get().counters.find((c) => c.id === id);
      if (target?.notificationId) {
        await cancelCounterReminder(target.notificationId);
      }
      await deleteCounterById(id);
      set((state) => ({
        counters: state.counters.filter((c) => c.id !== id),
        dailyLogs: state.dailyLogs.filter((l) => l.counterId !== id),
        sessionLogs: state.sessionLogs.filter((s) => s.counterId !== id),
      }));
    },

    restoreDeletedCounter: async (counter, logs) => {
      await get().flushPendingWrites();
      const restored: Counter = { ...counter, notificationId: null };
      await saveCounter(restored);
      if (logs.length > 0) {
        await persistCountBatch(
          [{ id: restored.id, totalCount: restored.totalCount, updatedAt: restored.updatedAt }],
          logs
        );
      }
      set((state) => ({
        counters: sortCounters([...state.counters.filter((c) => c.id !== restored.id), restored]),
        dailyLogs: [
          ...state.dailyLogs.filter((l) => l.counterId !== restored.id),
          ...logs,
        ],
      }));
    },

    togglePinCounter: async (id) => {
      const target = get().counters.find((c) => c.id === id);
      if (!target) return;
      await get().updateCounter(id, { pinned: !target.pinned });
    },

    toggleLockCounter: async (id) => {
      const target = get().counters.find((c) => c.id === id);
      if (!target) return;
      await get().updateCounter(id, { locked: !target.locked });
    },

    toggleHideCounter: async (id) => {
      const target = get().counters.find((c) => c.id === id);
      if (!target) return;
      await get().updateCounter(id, { hidden: !target.hidden });
    },

    toggleArchiveCounter: async (id) => {
      const target = get().counters.find((c) => c.id === id);
      if (!target) return;
      await get().updateCounter(id, { archived: !target.archived });
    },

    reorderCounters: async (orderedIds) => {
      const counters = get().counters;
      const orderMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => orderMap.set(id, idx));

      // Keep pinned invariant aligned with the user's dragged order so dragging any card
      // above a pinned card (or to the very top) keeps it in that exact position.
      let seenUnpinned = false;
      const pinnedMap = new Map<string, boolean>();
      for (let i = orderedIds.length - 1; i >= 0; i--) {
        const id = orderedIds[i];
        const c = counters.find((item) => item.id === id);
        if (!c) continue;
        if (!c.pinned) {
          seenUnpinned = true;
          // If an unpinned item sits above a pinned item (checked below), we resolve forward
          pinnedMap.set(id, false);
        } else {
          pinnedMap.set(id, true);
        }
      }
      // Forward pass: any item placed before the last pinned item stays/becomes pinned
      let lastPinnedIndex = -1;
      orderedIds.forEach((id, idx) => {
        if (pinnedMap.get(id)) lastPinnedIndex = idx;
      });
      if (lastPinnedIndex >= 0 && seenUnpinned) {
        for (let i = 0; i <= lastPinnedIndex; i++) {
          pinnedMap.set(orderedIds[i], true);
        }
      }

      const updates: { id: string; sortOrder: number; pinned?: boolean }[] = [];
      const nextCounters = counters.map((c) => {
        const nextOrder = orderMap.get(c.id);
        if (nextOrder !== undefined) {
          const nextPinned = pinnedMap.get(c.id) ?? c.pinned;
          updates.push({ id: c.id, sortOrder: nextOrder, pinned: nextPinned });
          return { ...c, sortOrder: nextOrder, pinned: nextPinned };
        }
        return c;
      });

      set({ counters: sortCounters(nextCounters) });
      await updateCounterOrders(updates);
    },

    updateSettings: async (patch) => {
      const nextSettings: AppSettings = {
        ...get().settings,
        ...patch,
      };
      const nextToday = formatLocalDate(
        new Date(),
        nextSettings.dayRolloverHour ?? 0,
        nextSettings.timezoneOffsetMin ?? null
      );
      set({ settings: nextSettings, todayDate: nextToday });
      await saveSettings(nextSettings);
      if (
        patch.streakReminderEnabled !== undefined ||
        patch.panchangRemindersEnabled !== undefined ||
        patch.reminderSoundEnabled !== undefined
      ) {
        void syncSpecialPracticeNotifications({
          streakReminderEnabled: nextSettings.streakReminderEnabled,
          panchangRemindersEnabled: nextSettings.panchangRemindersEnabled,
          soundEnabled: nextSettings.reminderSoundEnabled,
        });
      }
    },

    resetSettingsOnly: async () => {
      const prev = get().settings;
      const freshSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        onboardingCompleted: true,
        lastUsedCounterId: prev.lastUsedCounterId,
        lastAutoBackupDate: prev.lastAutoBackupDate,
        favoritePresetIds: prev.favoritePresetIds,
        customPresets: prev.customPresets,
      };
      const nextToday = formatLocalDate(
        new Date(),
        freshSettings.dayRolloverHour ?? 0,
        freshSettings.timezoneOffsetMin ?? null
      );
      set({ settings: freshSettings, todayDate: nextToday });
      await saveSettings(freshSettings);
    },

    finishSessionLog: async ({ counterId, startedAt, durationSec, count, mood = null, note = '' }) => {
      const counter = get().counters.find((c) => c.id === counterId);
      if (!counter || count <= 0) return null;
      const endedAt = new Date().toISOString();
      const s = get().settings;
      const session: SessionLog = {
        id: `ses-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        counterId,
        date: formatLocalDate(
          new Date(endedAt),
          s.dayRolloverHour ?? 0,
          s.timezoneOffsetMin ?? null
        ),
        startedAt,
        endedAt,
        durationSec: Math.max(0, Math.floor(durationSec)),
        count: Math.max(0, Math.floor(count)),
        malasCompleted: Math.floor(Math.max(0, count) / Math.max(1, counter.beadsPerMala)),
        mood: mood ?? null,
        note: note.trim(),
      };
      await saveSessionLog(session);
      set((state) => ({
        sessionLogs: [session, ...state.sessionLogs].slice(0, 500),
      }));
      return session;
    },

    saveManualDailyLog: async (counterId, date, rawCount) => {
      await get().flushPendingWrites();
      const state = get();
      const counter = state.counters.find((c) => c.id === counterId);
      if (!counter) return;

      const cleanCount = Math.max(0, Math.floor(rawCount));
      const cleanDate = date.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return;

      const prevLog = state.dailyLogs.find((l) => l.counterId === counterId && l.date === cleanDate);
      const prevCount = prevLog?.count ?? 0;
      const delta = cleanCount - prevCount;

      const newLog: DailyLog = {
        counterId,
        date: cleanDate,
        count: cleanCount,
        malasCompleted: Math.floor(cleanCount / Math.max(1, counter.beadsPerMala)),
      };

      const nextLogs = [...state.dailyLogs];
      const existingIdx = nextLogs.findIndex((l) => l.counterId === counterId && l.date === cleanDate);
      if (cleanCount === 0) {
        if (existingIdx >= 0) nextLogs.splice(existingIdx, 1);
        await deleteDailyLogEntry(counterId, cleanDate);
      } else {
        if (existingIdx >= 0) {
          nextLogs[existingIdx] = newLog;
        } else {
          nextLogs.unshift(newLog);
        }
        await upsertManualDailyLog(newLog);
      }

      const nextTotal = Math.max(0, counter.totalCount + delta);
      const updatedCounter: Counter = {
        ...counter,
        totalCount: nextTotal,
        updatedAt: new Date().toISOString(),
      };
      await persistCountBatch(
        [{ id: counterId, totalCount: nextTotal, updatedAt: updatedCounter.updatedAt }],
        []
      );

      const nextCounters = state.counters.map((c) => (c.id === counterId ? updatedCounter : c));
      set({
        counters: nextCounters,
        dailyLogs: nextLogs,
      });
      pushWidgetSnapshot(nextCounters, nextLogs, state.todayDate);
    },

    deletePastDailyLog: async (counterId, date) => {
      await get().saveManualDailyLog(counterId, date, 0);
    },

    toggleFavoritePreset: async (presetId) => {
      const prev = get().settings.favoritePresetIds ?? [];
      const exists = prev.includes(presetId);
      const nextFavs = exists ? prev.filter((id) => id !== presetId) : [...prev, presetId];
      await get().updateSettings({ favoritePresetIds: nextFavs });
    },

    addCustomPreset: async (input) => {
      const preset: MantraPreset = {
        ...input,
        id: `custom-${Date.now().toString(36)}`,
        isCustom: true,
      };
      const prev = get().settings.customPresets ?? [];
      await get().updateSettings({ customPresets: [preset, ...prev] });
      return preset;
    },

    deleteCustomPreset: async (presetId) => {
      const prev = get().settings.customPresets ?? [];
      await get().updateSettings({
        customPresets: prev.filter((p) => p.id !== presetId),
      });
    },

    importBackup: async (payload) => {
      await get().flushPendingWrites();
      await cancelAllReminders();
      await importBackupPayload(payload);
      const { counters, dailyLogs, sessionLogs = [], settings } = await loadAllData();
      set({
        counters: sortCounters(counters),
        dailyLogs,
        sessionLogs,
        settings,
        undoStackByCounter: {},
        redoStackByCounter: {},
        pausedAtMalaByCounter: {},
      });
      return counters.length;
    },

    resetAllData: async () => {
      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      dirtyCounterIds.clear();
      dirtyLogKeys.clear();
      await cancelAllReminders();
      await resetAllDatabaseData();
      const freshSettings: AppSettings = { ...DEFAULT_SETTINGS, onboardingCompleted: true };
      await saveSettings(freshSettings);
      set({
        counters: [],
        dailyLogs: [],
        sessionLogs: [],
        settings: freshSettings,
        undoStackByCounter: {},
        redoStackByCounter: {},
        pausedAtMalaByCounter: {},
      });
    },
  };
});
