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
export type TimeOfDayBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export function getLocalHourBucket(isoTimestamp: string): TimeOfDayBucket {
  const date = new Date(isoTimestamp);
  const hour = Number.isNaN(date.getTime()) ? 12 : date.getHours();
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function getWeekStartDate(dateStr: string = formatLocalDate()): string {
  const d = parseLocalDate(dateStr);
  const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return addLocalDays(dateStr, diffToMonday);
}

export function getMonthPrefix(dateStr: string = formatLocalDate()): string {
  return dateStr.slice(0, 7);
}

export function daysBetweenLocalDates(startDateStr: string, endDateStr: string): number {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

export function calculateStreaks(
  activeDates: string[],
  todayStr: string = formatLocalDate(),
  maxFreezeGaps: number = 0
): { currentStreak: number; bestStreak: number } {
  const uniqueSorted = Array.from(new Set(activeDates)).sort();
  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const freezeLimit = Math.max(0, Math.floor(maxFreezeGaps));
  let bestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;
  let freezeUsedInBest = 0;

  for (const d of uniqueSorted) {
    if (prevDate === null) {
      running = 1;
      freezeUsedInBest = 0;
    } else {
      const gapDays = daysBetweenLocalDates(prevDate, d);
      const missedDays = Math.max(0, gapDays - 1);
      if (gapDays === 1) {
        running += 1;
      } else if (missedDays > 0 && freezeUsedInBest + missedDays <= freezeLimit) {
        freezeUsedInBest += missedDays;
        running += 1;
      } else {
        running = 1;
        freezeUsedInBest = 0;
      }
    }
    if (running > bestStreak) {
      bestStreak = running;
    }
    prevDate = d;
  }

  // Walk backwards from the latest active date (up to yesterday or freezeLimit grace days from today)
  let currentStreak = 0;
  const sortedDesc = [...uniqueSorted].reverse();
  const latestActive = sortedDesc[0];
  const gapFromToday = daysBetweenLocalDates(latestActive, todayStr);
  // Grace window: today (0), yesterday (1), plus freezeLimit forgiveness days
  if (gapFromToday >= 0 && gapFromToday <= 1 + freezeLimit) {
    let freezeUsed = Math.max(0, gapFromToday - 1);
    currentStreak = 1;
    let prev = latestActive;
    for (let i = 1; i < sortedDesc.length; i++) {
      const older = sortedDesc[i];
      const gap = daysBetweenLocalDates(older, prev);
      const missed = Math.max(0, gap - 1);
      if (gap === 1) {
        currentStreak += 1;
        prev = older;
      } else if (missed > 0 && freezeUsed + missed <= freezeLimit) {
        freezeUsed += missed;
        currentStreak += 1;
        prev = older;
      } else {
        break;
      }
    }
  } else if (gapFromToday < 0) {
    // Future dates in log: still compute trailing chain starting from today if present
    const dateSet = new Set(uniqueSorted);
    let cursor = dateSet.has(todayStr) ? todayStr : addLocalDays(todayStr, -1);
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
