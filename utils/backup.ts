import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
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
