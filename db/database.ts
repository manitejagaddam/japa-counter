import { AppSettings, BackupPayload, Counter, DailyLog } from '@/types/japa';
import {
  createSeedCounters,
  DEFAULT_SETTINGS,
  sanitizeCounter,
  sanitizeSettings,
} from './defaults';

export { DEFAULT_SETTINGS };

const STORAGE_KEY = 'japa_counter_web_db_v1';

interface WebStoreShape {
  seeded: boolean;
  counters: Counter[];
  dailyLogs: DailyLog[];
  settings: AppSettings;
}

let memoryFallback: WebStoreShape | null = null;

function readStorage(): WebStoreShape {
  let raw: string | null = null;
  try {
    if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(STORAGE_KEY);
    }
  } catch {
    raw = null;
  }

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<WebStoreShape>;
      const data: WebStoreShape = {
        seeded: Boolean(parsed.seeded),
        counters: Array.isArray(parsed.counters) ? parsed.counters.map(sanitizeCounter) : [],
        dailyLogs: Array.isArray(parsed.dailyLogs) ? parsed.dailyLogs : [],
        settings: sanitizeSettings(parsed.settings),
      };
      memoryFallback = data;
      return data;
    } catch {
      // Fall through to fresh initialization
    }
  }

  if (memoryFallback) {
    return memoryFallback;
  }

  const initial: WebStoreShape = {
    seeded: true,
    counters: createSeedCounters(),
    dailyLogs: [],
    settings: { ...DEFAULT_SETTINGS },
  };
  writeStorage(initial);
  return initial;
}

function writeStorage(data: WebStoreShape): void {
  memoryFallback = data;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore quota or SSR restrictions
  }
}

export async function loadAllData(): Promise<{
  counters: Counter[];
  dailyLogs: DailyLog[];
  settings: AppSettings;
}> {
  const data = readStorage();
  return {
    counters: data.counters,
    dailyLogs: data.dailyLogs,
    settings: data.settings,
  };
}

export async function saveCounter(counter: Counter): Promise<void> {
  const data = readStorage();
  const idx = data.counters.findIndex((c) => c.id === counter.id);
  const nextCounters = [...data.counters];
  if (idx >= 0) {
    nextCounters[idx] = counter;
  } else {
    nextCounters.push(counter);
  }
  writeStorage({ ...data, counters: nextCounters });
}

export async function deleteCounterById(counterId: string): Promise<void> {
  const data = readStorage();
  writeStorage({
    ...data,
    counters: data.counters.filter((c) => c.id !== counterId),
    dailyLogs: data.dailyLogs.filter((l) => l.counterId !== counterId),
  });
}

export async function updateCounterOrders(
  updates: { id: string; sortOrder: number; pinned?: boolean }[]
): Promise<void> {
  const data = readStorage();
  const map = new Map(updates.map((u) => [u.id, u]));
  const nextCounters = data.counters.map((c) => {
    const upd = map.get(c.id);
    if (!upd) return c;
    return {
      ...c,
      sortOrder: upd.sortOrder,
      pinned: upd.pinned !== undefined ? upd.pinned : c.pinned,
    };
  });
  writeStorage({ ...data, counters: nextCounters });
}

export async function persistCountBatch(
  counterUpdates: { id: string; totalCount: number; updatedAt: string }[],
  logUpdates: DailyLog[]
): Promise<void> {
  if (counterUpdates.length === 0 && logUpdates.length === 0) return;
  const data = readStorage();

  const counterMap = new Map(counterUpdates.map((u) => [u.id, u]));
  const nextCounters = data.counters.map((c) => {
    const upd = counterMap.get(c.id);
    return upd ? { ...c, totalCount: upd.totalCount, updatedAt: upd.updatedAt } : c;
  });

  const nextLogs = [...data.dailyLogs];
  for (const l of logUpdates) {
    const idx = nextLogs.findIndex(
      (item) => item.counterId === l.counterId && item.date === l.date
    );
    if (idx >= 0) {
      nextLogs[idx] = l;
    } else {
      nextLogs.push(l);
    }
  }

  writeStorage({ ...data, counters: nextCounters, dailyLogs: nextLogs });
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const data = readStorage();
  writeStorage({ ...data, settings });
}

export async function importBackupPayload(payload: BackupPayload): Promise<void> {
  const next: WebStoreShape = {
    seeded: true,
    counters: payload.counters.map((c) =>
      sanitizeCounter({ ...c, notificationId: null })
    ),
    dailyLogs: payload.dailyLogs.map((l) => ({
      counterId: l.counterId,
      date: l.date,
      count: Math.max(0, l.count),
      malasCompleted: Math.max(0, l.malasCompleted),
    })),
    settings: sanitizeSettings({ ...payload.settings, onboardingCompleted: true }),
  };
  writeStorage(next);
}

export async function resetAllDatabaseData(): Promise<void> {
  writeStorage({
    seeded: true,
    counters: [],
    dailyLogs: [],
    settings: { ...DEFAULT_SETTINGS },
  });
}
