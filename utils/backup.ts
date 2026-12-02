import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { AppSettings, BackupPayload, Counter, DailyLog, SessionLog } from '@/types/japa';
import { formatLocalDate } from './date';

export function buildBackupPayload(
  counters: Counter[],
  dailyLogs: DailyLog[],
  settings: AppSettings,
  sessionLogs: SessionLog[] = []
): BackupPayload {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    app: 'Japa Counter',
    settings,
    counters,
    dailyLogs,
    sessionLogs,
  };
}

export async function exportBackupToShareSheet(
  counters: Counter[],
  dailyLogs: DailyLog[],
  settings: AppSettings,
  sessionLogs: SessionLog[] = []
): Promise<boolean> {
  const payload = buildBackupPayload(counters, dailyLogs, settings, sessionLogs);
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

export interface AutoBackupEntry {
  fileName: string;
  date: string;
  uri: string;
}

export function parseBackupJson(rawText: string): BackupPayload {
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

export function listAutoBackups(): AutoBackupEntry[] {
  if (Platform.OS === 'web') return [];
  try {
    const backupDir = new Directory(Paths.document, 'backups');
    if (!backupDir.exists) return [];
    return backupDir
      .list()
      .filter(
        (entry): entry is File =>
          entry instanceof File &&
          entry.name.startsWith('japa-auto-') &&
          entry.name.endsWith('.json')
      )
      .map((file) => ({
        fileName: file.name,
        date: file.name.replace('japa-auto-', '').replace('.json', ''),
        uri: file.uri,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch {
    return [];
  }
}

export async function readAutoBackupPayload(uri: string): Promise<BackupPayload> {
  const file = new File(uri);
  const rawText = await file.text();
  return parseBackupJson(rawText);
}

export async function runDailyAutoBackup(
  counters: Counter[],
  dailyLogs: DailyLog[],
  settings: AppSettings,
  sessionLogs: SessionLog[] = []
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

  const payload = buildBackupPayload(counters, dailyLogs, settings, sessionLogs);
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

function escapeHtml(text: string | number): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function exportPracticeReportPdfToShareSheet(
  counters: Counter[],
  dailyLogs: DailyLog[]
): Promise<boolean> {
  const counterMap = new Map(counters.map((c) => [c.id, c]));
  const totalChants = counters.reduce((sum, c) => sum + c.totalCount, 0);
  const totalMalas = counters.reduce(
    (sum, c) => sum + Math.floor(c.totalCount / Math.max(1, c.beadsPerMala)),
    0
  );

  const counterRows = counters
    .map((c) => {
      const malas = Math.floor(c.totalCount / Math.max(1, c.beadsPerMala));
      const sankalpa = c.sankalpaTargetCount
        ? `${c.totalCount} / ${c.sankalpaTargetCount}`
        : '—';
      return `<tr>
        <td><strong>${escapeHtml(c.name)}</strong><br/><span class="muted">${escapeHtml(c.mantraText)}</span></td>
        <td class="num">${escapeHtml(c.totalCount)}</td>
        <td class="num">${escapeHtml(malas)}</td>
        <td class="num">${escapeHtml(c.beadsPerMala)}</td>
        <td class="num">${escapeHtml(sankalpa)}</td>
      </tr>`;
    })
    .join('');

  const logRows = [...dailyLogs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 120)
    .map((l) => {
      const c = counterMap.get(l.counterId);
      const malas = (l.count / Math.max(1, c?.beadsPerMala ?? 108)).toFixed(2);
      return `<tr>
        <td>${escapeHtml(l.date)}</td>
        <td>${escapeHtml(c?.name ?? l.counterId)}</td>
        <td class="num">${escapeHtml(l.count)}</td>
        <td class="num">${escapeHtml(malas)}</td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 28px; color: #241911; }
  h1 { color: #C26D27; margin-bottom: 4px; }
  .sub { color: #6B5749; font-size: 12px; margin-bottom: 18px; }
  .summary { display: flex; gap: 16px; margin-bottom: 22px; }
  .pill { background: #FFF5E8; border: 1px solid #EAD7BE; border-radius: 10px; padding: 10px 16px; }
  .pill strong { display: block; font-size: 20px; color: #C26D27; }
  h2 { font-size: 15px; margin-top: 20px; border-bottom: 1px solid #EAD7BE; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
  th, td { border-bottom: 1px solid #EFE4D6; padding: 7px 6px; text-align: left; vertical-align: top; }
  th { color: #6B5749; font-weight: 600; }
  td.num, th.num { text-align: right; }
  .muted { color: #7C695B; font-size: 11px; }
</style>
</head>
<body>
  <h1>Japa Counter — Practice Report</h1>
  <div class="sub">Generated on ${escapeHtml(formatLocalDate())} &bull; 100% Local Data</div>
  <div class="summary">
    <div class="pill"><strong>${escapeHtml(totalChants.toLocaleString())}</strong>Total Chants</div>
    <div class="pill"><strong>${escapeHtml(totalMalas.toLocaleString())}</strong>Completed Malas</div>
    <div class="pill"><strong>${escapeHtml(counters.length)}</strong>Counters</div>
  </div>
  <h2>Counters Summary</h2>
  <table>
    <thead><tr><th>Practice</th><th class="num">Total Chants</th><th class="num">Malas</th><th class="num">Beads/Mala</th><th class="num">Sankalpa</th></tr></thead>
    <tbody>${counterRows}</tbody>
  </table>
  <h2>Recent Daily Logs</h2>
  <table>
    <thead><tr><th>Date</th><th>Counter</th><th class="num">Count</th><th class="num">Malas</th></tr></thead>
    <tbody>${logRows}</tbody>
  </table>
</body>
</html>`;

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return true;
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return false;
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Export Japa Practice Report (PDF)',
    UTI: 'com.adobe.pdf',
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

  return parseBackupJson(rawText);
}
