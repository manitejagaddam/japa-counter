import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { AppSettings, BackupPayload, Counter, DailyLog } from '@/types/japa';
import { formatLocalDate } from './date';

export function buildBackupPayload(
  counters: Counter[],
  dailyLogs: DailyLog[],
  settings: AppSettings
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'Japa Counter',
    settings,
    counters,
    dailyLogs,
  };
}

export async function exportBackupToShareSheet(
  counters: Counter[],
  dailyLogs: DailyLog[],
  settings: AppSettings
): Promise<boolean> {
  const payload = buildBackupPayload(counters, dailyLogs, settings);
  const json = JSON.stringify(payload, null, 2);
  const fileName = `japa-counter-backup-${formatLocalDate()}.json`;

  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }

  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return false;
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export Japa Counter Backup',
    UTI: 'public.json',
  });
  return true;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportCsvLogsToShareSheet(
  counters: Counter[],
  dailyLogs: DailyLog[]
): Promise<boolean> {
  const counterMap = new Map(counters.map((c) => [c.id, c]));
  const sortedLogs = [...dailyLogs].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    const ca = counterMap.get(a.counterId);
    const cb = counterMap.get(b.counterId);
    return (ca?.sortOrder ?? 999) - (cb?.sortOrder ?? 999);
  });

  const rows: string[] = ['Date,Counter,Mantra,BeadsPerMala,Count,Malas'];
  for (const log of sortedLogs) {
    const counter = counterMap.get(log.counterId);
    const beadsPerMala = counter?.beadsPerMala ?? 108;
    const malas = (log.count / Math.max(1, beadsPerMala)).toFixed(2);
    rows.push(
      [
        escapeCsvCell(log.date),
        escapeCsvCell(counter?.name ?? log.counterId),
        escapeCsvCell(counter?.mantraText ?? ''),
        escapeCsvCell(beadsPerMala),
        escapeCsvCell(log.count),
        escapeCsvCell(malas),
      ].join(',')
    );
  }

  const csv = rows.join('\n');
  const fileName = `japa-counter-logs-${formatLocalDate()}.csv`;

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }

  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(csv);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return false;
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export Japa Daily Logs (CSV)',
    UTI: 'public.comma-separated-values-text',
  });
  return true;
}

export async function runDailyAutoBackup(
  counters: Counter[],
  dailyLogs: DailyLog[],
  settings: AppSettings
): Promise<string | null> {
  if (Platform.OS === 'web' || !settings.autoBackupEnabled) {
    return null;
  }

  const today = formatLocalDate();
  if (settings.lastAutoBackupDate === today) {
    return null;
  }

  const backupDir = new Directory(Paths.document, 'backups');
  backupDir.create({ idempotent: true });

  const payload = buildBackupPayload(counters, dailyLogs, settings);
  const json = JSON.stringify(payload);
  const fileName = `japa-auto-${today}.json`;
  const file = new File(backupDir, fileName);
  file.create({ overwrite: true });
  await file.write(json);

  // Keep only the latest 7 daily auto-backup snapshots
  const entries = backupDir
    .list()
    .filter(
      (entry): entry is File =>
        entry instanceof File &&
        entry.name.startsWith('japa-auto-') &&
        entry.name.endsWith('.json')
    )
    .sort((a, b) => b.name.localeCompare(a.name));

  for (const oldFile of entries.slice(7)) {
    try {
      oldFile.delete();
    } catch {
      // Ignore cleanup failures
    }
  }

  return today;
}

export async function pickAndParseBackup(): Promise<BackupPayload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let rawText = '';

  if (Platform.OS === 'web') {
    const res = await fetch(asset.uri);
    rawText = await res.text();
  } else {
    const pickedFile = new File(asset.uri);
    rawText = await pickedFile.text();
  }

  const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray(parsed.counters) ||
    !Array.isArray(parsed.dailyLogs) ||
    !parsed.settings
  ) {
    throw new Error('Invalid backup structure');
  }

  return parsed as BackupPayload;
}
