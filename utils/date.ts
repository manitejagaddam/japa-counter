/**
 * Formats a Date into local YYYY-MM-DD without UTC drift.
 */
export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a local YYYY-MM-DD string into a Date at local noon (safe across DST transitions).
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

/**
 * Adds a number of calendar days to a local YYYY-MM-DD string.
 */
export function addLocalDays(dateStr: string, deltaDays: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalDate(dt);
}

/**
 * Returns an array of local YYYY-MM-DD strings ending at endDateStr (inclusive).
 */
export function getLastNDays(n: number, endDateStr: string = formatLocalDate()): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    days.push(addLocalDays(endDateStr, -i));
  }
  return days;
}

/**
 * Computes current and best consecutive day streaks from a list of active YYYY-MM-DD strings.
 * Current streak stays alive if the user chanted today OR yesterday.
 */
export function calculateStreaks(
  activeDates: string[],
  todayStr: string = formatLocalDate()
): { currentStreak: number; bestStreak: number } {
  const uniqueSorted = Array.from(new Set(activeDates)).sort();
  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const dateSet = new Set(uniqueSorted);
  let bestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;

  for (const d of uniqueSorted) {
    if (prevDate !== null && addLocalDays(prevDate, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) {
      bestStreak = running;
    }
    prevDate = d;
  }

  let currentStreak = 0;
  let cursor = dateSet.has(todayStr) ? todayStr : addLocalDays(todayStr, -1);
  if (dateSet.has(cursor)) {
    while (dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addLocalDays(cursor, -1);
    }
  }

  return { currentStreak, bestStreak };
}

/**
 * Formats seconds into MM:SS or HH:MM:SS for the session timer.
 */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/**
 * Formats a 24h "HH:MM" string into a friendly 12h or 24h display string.
 */
export function formatReminderTime(timeStr: string | null): string {
  if (!timeStr) return '07:00';
  const [hRaw, mRaw] = timeStr.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? hRaw : 7;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}
