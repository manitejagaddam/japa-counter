import * as SQLite from 'expo-sqlite';
import { DEFAULT_MILESTONES } from '@/constants/themes';
import { AppSettings, BackupPayload, Counter, DailyLog } from '@/types/japa';
import { normalizeBeadsPerMala, normalizeStepSize } from '@/utils/counting';

const DB_NAME = 'japa_counter.db';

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
};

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
      notification_id TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      counter_id TEXT NOT NULL,
      date TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      malas_completed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (counter_id, date),
      FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);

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

async function seedInitialCounters(db: SQLite.SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();
  const seeds: Counter[] = [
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
    },
    {
      id: 'seed-gayatri-mantra',
      name: 'Gayatri Mantra',
      mantraText: 'ॐ भूर्भुवः स्वः\nतत्सवितुर्वरेण्यं\nभर्गो देवस्य धीमहि\nधियो यो नः प्रचोदयात्',
      transliteration:
        'Om Bhur Bhuvah Svah\nTat Savitur Varenyam\nBhargo Devasya Dhimahi\nDhiyo Yo Nah Prachodayat',
      meaning: 'We meditate on the radiant light of the Divine Creator; may it illuminate our intellect.',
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
    },
  ];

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
    reminderMessage: row.reminder_message,
    notificationId: row.notification_id,
  };
}

async function insertCounterRow(db: SQLite.SQLiteDatabase, c: Counter): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO counters (
      id, name, mantra_text, transliteration, meaning,
      beads_per_mala, total_count, daily_goal_malas, color, icon,
      pinned, archived, sort_order, created_at, updated_at,
      haptics_enabled, sound_enabled, bell_on_completion, step_size,
      stop_at_target, pause_on_completion, reminder_enabled,
      reminder_time, reminder_message, notification_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    ]
  );
}

export async function loadAllData(): Promise<{
  counters: Counter[];
  dailyLogs: DailyLog[];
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

  const settingsRow = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    ['settings_json']
  );

  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  if (settingsRow?.value) {
    try {
      const parsed = JSON.parse(settingsRow.value) as Partial<AppSettings>;
      settings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        milestones:
          Array.isArray(parsed.milestones) && parsed.milestones.length > 0
            ? parsed.milestones
            : [...DEFAULT_MILESTONES],
      };
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
  }

  return { counters, dailyLogs, settings };
}

export async function saveCounter(counter: Counter): Promise<void> {
  const db = await getDb();
  await insertCounterRow(db, counter);
}

export async function deleteCounterById(counterId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM counters WHERE id = ?', [counterId]);
}

export async function updateCounterOrders(updates: Array<{ id: string; sortOrder: number }>): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const item of updates) {
      await txn.runAsync('UPDATE counters SET sort_order = ? WHERE id = ?', [
        item.sortOrder,
        item.id,
      ]);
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
    await txn.runAsync('DELETE FROM daily_logs');
    await txn.runAsync('DELETE FROM counters');

    for (const c of payload.counters) {
      await txn.runAsync(
        `INSERT OR REPLACE INTO counters (
          id, name, mantra_text, transliteration, meaning,
          beads_per_mala, total_count, daily_goal_malas, color, icon,
          pinned, archived, sort_order, created_at, updated_at,
          haptics_enabled, sound_enabled, bell_on_completion, step_size,
          stop_at_target, pause_on_completion, reminder_enabled,
          reminder_time, reminder_message, notification_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.name,
          c.mantraText ?? '',
          c.transliteration ?? '',
          c.meaning ?? '',
          normalizeBeadsPerMala(c.beadsPerMala),
          Math.max(0, Math.floor(c.totalCount ?? 0)),
          c.dailyGoalMalas ?? null,
          c.color ?? '#C26D27',
          c.icon ?? 'om',
          c.pinned ? 1 : 0,
          c.archived ? 1 : 0,
          c.sortOrder ?? 0,
          c.createdAt ?? new Date().toISOString(),
          c.updatedAt ?? new Date().toISOString(),
          c.hapticsEnabled !== false ? 1 : 0,
          c.soundEnabled !== false ? 1 : 0,
          c.bellOnCompletion !== false ? 1 : 0,
          normalizeStepSize(c.stepSize ?? 1),
          c.stopAtTarget ? 1 : 0,
          c.pauseOnCompletion ? 1 : 0,
          c.reminderEnabled ? 1 : 0,
          c.reminderTime ?? null,
          c.reminderMessage ?? null,
          null,
        ]
      );
    }

    for (const log of payload.dailyLogs) {
      await txn.runAsync(
        `INSERT OR REPLACE INTO daily_logs (counter_id, date, count, malas_completed)
         VALUES (?, ?, ?, ?)`,
        [log.counterId, log.date, Math.max(0, log.count), Math.max(0, log.malasCompleted)]
      );
    }

    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...payload.settings,
      onboardingCompleted: true,
    };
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
    await txn.runAsync('DELETE FROM daily_logs');
    await txn.runAsync('DELETE FROM counters');
    await txn.runAsync('DELETE FROM app_settings');
    await txn.runAsync(
      'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
      ['seeded_v1', 'true']
    );
  });
}
