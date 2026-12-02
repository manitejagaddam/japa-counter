import * as SQLite from 'expo-sqlite';
import { AppSettings, BackupPayload, Counter, DailyLog, SessionLog, SessionMood } from '@/types/japa';
import { normalizeBeadsPerMala, normalizeStepSize } from '@/utils/counting';
import { createSeedCounters, DEFAULT_SETTINGS, sanitizeCounter, sanitizeSettings, sanitizeWeekdays } from './defaults';

export { DEFAULT_SETTINGS };

const DB_NAME = 'japa_counter.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await initializeSchema(db);
      return db;
    })();
  }
  return dbPromise;
}

async function initializeSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS counters (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      mantra_text TEXT NOT NULL DEFAULT '',
      transliteration TEXT NOT NULL DEFAULT '',
      meaning TEXT NOT NULL DEFAULT '',
      beads_per_mala INTEGER NOT NULL DEFAULT 108,
      total_count INTEGER NOT NULL DEFAULT 0,
      daily_goal_malas INTEGER,
      color TEXT NOT NULL DEFAULT '#C26D27',
      icon TEXT NOT NULL DEFAULT 'om',
      pinned INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      haptics_enabled INTEGER NOT NULL DEFAULT 1,
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      bell_on_completion INTEGER NOT NULL DEFAULT 1,
      step_size INTEGER NOT NULL DEFAULT 1,
      stop_at_target INTEGER NOT NULL DEFAULT 0,
      pause_on_completion INTEGER NOT NULL DEFAULT 0,
      reminder_enabled INTEGER NOT NULL DEFAULT 0,
      reminder_time TEXT,
      reminder_message TEXT,
      notification_id TEXT,
      pacing_interval_sec INTEGER,
      reference_audio_uri TEXT,
      sankalpa_target_count INTEGER,
      sankalpa_end_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      namavali_mode INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'universal',
      locked INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0,
      sitting_target_malas INTEGER,
      completion_message TEXT,
      auto_count_enabled INTEGER NOT NULL DEFAULT 0,
      background_tint TEXT NOT NULL DEFAULT 'none',
      weekly_goal_malas INTEGER,
      monthly_goal_malas INTEGER,
      anushthan_days INTEGER,
      anushthan_start_date TEXT,
      dedication_text TEXT,
      reminder_weekdays TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
      secondary_reminder_time TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      counter_id TEXT NOT NULL,
      date TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      malas_completed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (counter_id, date),
      FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS session_logs (
      id TEXT PRIMARY KEY NOT NULL,
      counter_id TEXT NOT NULL,
      date TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      count INTEGER NOT NULL DEFAULT 0,
      malas_completed INTEGER NOT NULL DEFAULT 0,
      mood TEXT,
      note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);

  await ensureCounterColumns(db);

  const seededRow = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    ['seeded_v1']
  );

  if (!seededRow) {
    await seedInitialCounters(db);
    await db.runAsync(
      'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
      ['seeded_v1', 'true']
    );
  }
}

async function ensureCounterColumns(db: SQLite.SQLiteDatabase): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(counters)');
  const existing = new Set(cols.map((c) => c.name));
  const migrations: [string, string][] = [
    ['pacing_interval_sec', 'INTEGER'],
    ['reference_audio_uri', 'TEXT'],
    ['sankalpa_target_count', 'INTEGER'],
    ['sankalpa_end_date', 'TEXT'],
    ['notes', "TEXT NOT NULL DEFAULT ''"],
    ['namavali_mode', 'INTEGER NOT NULL DEFAULT 0'],
    ['category', "TEXT NOT NULL DEFAULT 'universal'"],
    ['locked', 'INTEGER NOT NULL DEFAULT 0'],
    ['hidden', 'INTEGER NOT NULL DEFAULT 0'],
    ['sitting_target_malas', 'INTEGER'],
    ['completion_message', 'TEXT'],
    ['auto_count_enabled', 'INTEGER NOT NULL DEFAULT 0'],
    ['background_tint', "TEXT NOT NULL DEFAULT 'none'"],
    ['weekly_goal_malas', 'INTEGER'],
    ['monthly_goal_malas', 'INTEGER'],
    ['anushthan_days', 'INTEGER'],
    ['anushthan_start_date', 'TEXT'],
    ['dedication_text', 'TEXT'],
    ['reminder_weekdays', "TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]'"],
    ['secondary_reminder_time', 'TEXT'],
  ];
  for (const [col, def] of migrations) {
    if (!existing.has(col)) {
      await db.execAsync(`ALTER TABLE counters ADD COLUMN ${col} ${def};`);
    }
  }
}

async function seedInitialCounters(db: SQLite.SQLiteDatabase): Promise<void> {
  const seeds = createSeedCounters();
  for (const counter of seeds) {
    await insertCounterRow(db, counter);
  }
}

interface CounterRow {
  id: string;
  name: string;
  mantra_text: string;
  transliteration: string;
  meaning: string;
  beads_per_mala: number;
  total_count: number;
  daily_goal_malas: number | null;
  color: string;
  icon: string;
  pinned: number;
  archived: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  haptics_enabled: number;
  sound_enabled: number;
  bell_on_completion: number;
  step_size: number;
  stop_at_target: number;
  pause_on_completion: number;
  reminder_enabled: number;
  reminder_time: string | null;
  reminder_message: string | null;
  notification_id: string | null;
  pacing_interval_sec?: number | null;
  reference_audio_uri?: string | null;
  sankalpa_target_count?: number | null;
  sankalpa_end_date?: string | null;
  notes?: string | null;
  namavali_mode?: number | null;
  category?: string | null;
  locked?: number | null;
  hidden?: number | null;
  sitting_target_malas?: number | null;
  completion_message?: string | null;
  auto_count_enabled?: number | null;
  background_tint?: string | null;
  weekly_goal_malas?: number | null;
  monthly_goal_malas?: number | null;
  anushthan_days?: number | null;
  anushthan_start_date?: string | null;
  dedication_text?: string | null;
  reminder_weekdays?: string | null;
  secondary_reminder_time?: string | null;
}

function parseWeekdaysJson(raw?: string | null): number[] {
  if (!raw) return [0, 1, 2, 3, 4, 5, 6];
  try {
    return sanitizeWeekdays(JSON.parse(raw));
  } catch {
    return [0, 1, 2, 3, 4, 5, 6];
  }
}

function mapRowToCounter(row: CounterRow): Counter {
  return {
    id: row.id,
    name: row.name,
    mantraText: row.mantra_text,
    transliteration: row.transliteration,
    meaning: row.meaning,
    beadsPerMala: normalizeBeadsPerMala(row.beads_per_mala),
    totalCount: Math.max(0, row.total_count),
    dailyGoalMalas: row.daily_goal_malas,
    color: row.color,
    icon: row.icon,
    pinned: row.pinned === 1,
    archived: row.archived === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    hapticsEnabled: row.haptics_enabled === 1,
    soundEnabled: row.sound_enabled === 1,
    bellOnCompletion: row.bell_on_completion === 1,
    stepSize: normalizeStepSize(row.step_size),
    stopAtTarget: row.stop_at_target === 1,
    pauseOnCompletion: row.pause_on_completion === 1,
    reminderEnabled: row.reminder_enabled === 1,
    reminderTime: row.reminder_time,
    reminderWeekdays: parseWeekdaysJson(row.reminder_weekdays),
    secondaryReminderTime: row.secondary_reminder_time ?? null,
    reminderMessage: row.reminder_message,
    notificationId: row.notification_id,
    pacingIntervalSec: row.pacing_interval_sec ?? null,
    referenceAudioUri: row.reference_audio_uri ?? null,
    sankalpaTargetCount: row.sankalpa_target_count ?? null,
    sankalpaEndDate: row.sankalpa_end_date ?? null,
    notes: row.notes ?? '',
    namavaliMode: row.namavali_mode === 1,
    category: row.category ?? 'universal',
    locked: row.locked === 1,
    hidden: row.hidden === 1,
    sittingTargetMalas: row.sitting_target_malas ?? null,
    completionMessage: row.completion_message ?? null,
    autoCountEnabled: row.auto_count_enabled === 1,
    backgroundTint:
      row.background_tint === 'lotus' ||
      row.background_tint === 'mandala' ||
      row.background_tint === 'aura'
        ? row.background_tint
        : 'none',
    weeklyGoalMalas: row.weekly_goal_malas ?? null,
    monthlyGoalMalas: row.monthly_goal_malas ?? null,
    anushthanDays: row.anushthan_days ?? null,
    anushthanStartDate: row.anushthan_start_date ?? null,
    dedicationText: row.dedication_text ?? null,
  };
}

async function insertCounterRow(
  db: Pick<SQLite.SQLiteDatabase, 'runAsync'>,
  c: Counter
): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO counters (
      id, name, mantra_text, transliteration, meaning,
      beads_per_mala, total_count, daily_goal_malas, color, icon,
      pinned, archived, sort_order, created_at, updated_at,
      haptics_enabled, sound_enabled, bell_on_completion, step_size,
      stop_at_target, pause_on_completion, reminder_enabled,
      reminder_time, reminder_message, notification_id,
      pacing_interval_sec, reference_audio_uri, sankalpa_target_count,
      sankalpa_end_date, notes, namavali_mode, category,
      locked, hidden, sitting_target_malas, completion_message, auto_count_enabled,
      background_tint, weekly_goal_malas, monthly_goal_malas,
      anushthan_days, anushthan_start_date, dedication_text,
      reminder_weekdays, secondary_reminder_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      c.id,
      c.name,
      c.mantraText,
      c.transliteration,
      c.meaning,
      c.beadsPerMala,
      c.totalCount,
      c.dailyGoalMalas,
      c.color,
      c.icon,
      c.pinned ? 1 : 0,
      c.archived ? 1 : 0,
      c.sortOrder,
      c.createdAt,
      c.updatedAt,
      c.hapticsEnabled ? 1 : 0,
      c.soundEnabled ? 1 : 0,
      c.bellOnCompletion ? 1 : 0,
      c.stepSize,
      c.stopAtTarget ? 1 : 0,
      c.pauseOnCompletion ? 1 : 0,
      c.reminderEnabled ? 1 : 0,
      c.reminderTime,
      c.reminderMessage,
      c.notificationId,
      c.pacingIntervalSec,
      c.referenceAudioUri,
      c.sankalpaTargetCount,
      c.sankalpaEndDate,
      c.notes,
      c.namavaliMode ? 1 : 0,
      c.category ?? 'universal',
      c.locked ? 1 : 0,
      c.hidden ? 1 : 0,
      c.sittingTargetMalas,
      c.completionMessage,
      c.autoCountEnabled ? 1 : 0,
      c.backgroundTint ?? 'none',
      c.weeklyGoalMalas ?? null,
      c.monthlyGoalMalas ?? null,
      c.anushthanDays ?? null,
      c.anushthanStartDate ?? null,
      c.dedicationText ?? null,
      JSON.stringify(sanitizeWeekdays(c.reminderWeekdays)),
      c.secondaryReminderTime ?? null,
    ]
  );
}

export async function loadAllData(): Promise<{
  counters: Counter[];
  dailyLogs: DailyLog[];
  sessionLogs: SessionLog[];
  settings: AppSettings;
}> {
  const db = await getDb();

  const counterRows = await db.getAllAsync<CounterRow>(
    'SELECT * FROM counters ORDER BY pinned DESC, sort_order ASC, created_at ASC'
  );
  const counters = counterRows.map(mapRowToCounter);

  const logRows = await db.getAllAsync<{
    counter_id: string;
    date: string;
    count: number;
    malas_completed: number;
  }>('SELECT counter_id, date, count, malas_completed FROM daily_logs ORDER BY date DESC');

  const dailyLogs: DailyLog[] = logRows.map((r) => ({
    counterId: r.counter_id,
    date: r.date,
    count: Math.max(0, r.count),
    malasCompleted: Math.max(0, r.malas_completed),
  }));

  const sessionRows = await db.getAllAsync<{
    id: string;
    counter_id: string;
    date: string;
    started_at: string;
    ended_at: string;
    duration_sec: number;
    count: number;
    malas_completed: number;
    mood: string | null;
    note: string;
  }>('SELECT * FROM session_logs ORDER BY ended_at DESC LIMIT 500');

  const sessionLogs: SessionLog[] = sessionRows.map((r) => ({
    id: r.id,
    counterId: r.counter_id,
    date: r.date,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    durationSec: Math.max(0, r.duration_sec),
    count: Math.max(0, r.count),
    malasCompleted: Math.max(0, r.malas_completed),
    mood: (r.mood as SessionMood | null) ?? null,
    note: r.note ?? '',
  }));

  const settingsRow = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    ['settings_json']
  );

  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  if (settingsRow?.value) {
    try {
      const parsed = JSON.parse(settingsRow.value) as Partial<AppSettings>;
      settings = sanitizeSettings(parsed);
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
  }

  return { counters, dailyLogs, sessionLogs, settings };
}

export async function saveCounter(counter: Counter): Promise<void> {
  const db = await getDb();
  await insertCounterRow(db, counter);
}

export async function deleteCounterById(counterId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM counters WHERE id = ?', [counterId]);
}

export async function saveSessionLog(session: SessionLog): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO session_logs (
      id, counter_id, date, started_at, ended_at, duration_sec, count, malas_completed, mood, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      session.id,
      session.counterId,
      session.date,
      session.startedAt,
      session.endedAt,
      Math.max(0, Math.floor(session.durationSec)),
      Math.max(0, Math.floor(session.count)),
      Math.max(0, Math.floor(session.malasCompleted)),
      session.mood,
      session.note,
    ]
  );
}

export async function upsertManualDailyLog(log: DailyLog): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO daily_logs (counter_id, date, count, malas_completed)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(counter_id, date) DO UPDATE SET
       count = excluded.count,
       malas_completed = excluded.malas_completed`,
    [log.counterId, log.date, Math.max(0, log.count), Math.max(0, log.malasCompleted)]
  );
}

export async function deleteDailyLogEntry(counterId: string, date: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM daily_logs WHERE counter_id = ? AND date = ?', [counterId, date]);
}

export async function updateCounterOrders(
  updates: { id: string; sortOrder: number; pinned?: boolean }[]
): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const item of updates) {
      if (item.pinned !== undefined) {
        await txn.runAsync('UPDATE counters SET sort_order = ?, pinned = ? WHERE id = ?', [
          item.sortOrder,
          item.pinned ? 1 : 0,
          item.id,
        ]);
      } else {
        await txn.runAsync('UPDATE counters SET sort_order = ? WHERE id = ?', [
          item.sortOrder,
          item.id,
        ]);
      }
    }
  });
}

export async function persistCountBatch(
  counterUpdates: Array<{ id: string; totalCount: number; updatedAt: string }>,
  logUpdates: DailyLog[]
): Promise<void> {
  if (counterUpdates.length === 0 && logUpdates.length === 0) return;
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const c of counterUpdates) {
      await txn.runAsync(
        'UPDATE counters SET total_count = ?, updated_at = ? WHERE id = ?',
        [c.totalCount, c.updatedAt, c.id]
      );
    }
    for (const l of logUpdates) {
      await txn.runAsync(
        `INSERT INTO daily_logs (counter_id, date, count, malas_completed)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(counter_id, date) DO UPDATE SET
           count = excluded.count,
           malas_completed = excluded.malas_completed`,
        [l.counterId, l.date, l.count, l.malasCompleted]
      );
    }
  });
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
    ['settings_json', JSON.stringify(settings)]
  );
}

export async function importBackupPayload(payload: BackupPayload): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('DELETE FROM session_logs');
    await txn.runAsync('DELETE FROM daily_logs');
    await txn.runAsync('DELETE FROM counters');

    for (const c of payload.counters) {
      await insertCounterRow(txn, sanitizeCounter({ ...c, notificationId: null }));
    }

    for (const log of payload.dailyLogs) {
      await txn.runAsync(
        `INSERT OR REPLACE INTO daily_logs (counter_id, date, count, malas_completed)
         VALUES (?, ?, ?, ?)`,
        [log.counterId, log.date, Math.max(0, log.count), Math.max(0, log.malasCompleted)]
      );
    }

    if (Array.isArray(payload.sessionLogs)) {
      for (const s of payload.sessionLogs) {
        await txn.runAsync(
          `INSERT OR REPLACE INTO session_logs (
            id, counter_id, date, started_at, ended_at, duration_sec, count, malas_completed, mood, note
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            s.counterId,
            s.date,
            s.startedAt,
            s.endedAt,
            Math.max(0, Math.floor(s.durationSec)),
            Math.max(0, Math.floor(s.count)),
            Math.max(0, Math.floor(s.malasCompleted)),
            s.mood ?? null,
            s.note ?? '',
          ]
        );
      }
    }

    const mergedSettings: AppSettings = sanitizeSettings({
      ...payload.settings,
      onboardingCompleted: true,
    });
    await txn.runAsync(
      'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
      ['settings_json', JSON.stringify(mergedSettings)]
    );
    await txn.runAsync(
      'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
      ['seeded_v1', 'true']
    );
  });
}

export async function resetAllDatabaseData(): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('DELETE FROM session_logs');
    await txn.runAsync('DELETE FROM daily_logs');
    await txn.runAsync('DELETE FROM counters');
    await txn.runAsync('DELETE FROM app_settings');
    await txn.runAsync(
      'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
      ['seeded_v1', 'true']
    );
  });
}
