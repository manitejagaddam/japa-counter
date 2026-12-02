import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { Counter } from '@/types/japa';
import { addLocalDays, formatLocalDate, getOfflinePanchangInfo, parseLocalDate } from './date';

export const REMINDER_CATEGORY_ID = 'japa-reminder';
export const SESSION_CATEGORY_ID = 'japa-session';
const ACTIVE_SESSION_NOTIF_ID = 'japa-active-session-controls';
const STREAK_GUARD_NOTIF_ID = 'japa-streak-guard';

let categoriesReady = false;

async function ensureNotificationCategories(): Promise<void> {
  if (categoriesReady || Platform.OS === 'web') return;
  categoriesReady = true;
  try {
    await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
      {
        identifier: 'SNOOZE_10',
        buttonTitle: 'Snooze 10m',
        options: { opensAppToForeground: false },
      },
    ]);
    await Notifications.setNotificationCategoryAsync(SESSION_CATEGORY_ID, [
      {
        identifier: 'INCREMENT_BEAD',
        buttonTitle: '+1 Bead',
        options: { opensAppToForeground: false },
      },
      {
        identifier: 'OPEN_COUNTER',
        buttonTitle: 'Open',
        options: { opensAppToForeground: true },
      },
    ]);
  } catch {
    // Ignore unsupported platforms
  }
}

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('japa-reminders', {
        name: 'Japa Practice Reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: 'default',
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'web'> {
  if (Platform.OS === 'web') return 'web';
  try {
    const existing = await Notifications.getPermissionsAsync();
    return existing.status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function openAppNotificationSettings(): Promise<void> {
  await Linking.openSettings().catch(() => {});
}

export async function cancelCounterReminder(notificationId: string | null): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  const ids = notificationId
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const singleId of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(singleId);
    } catch {
      // Already cancelled or expired
    }
  }
}

async function scheduleSingleTimeSlot(
  counter: Counter,
  timeStr: string,
  weekdays: number[],
  soundEnabled: boolean
): Promise<string[]> {
  await ensureNotificationCategories();
  const [hStr, mStr] = timeStr.split(':');
  const hour = Math.min(23, Math.max(0, Number(hStr) || 7));
  const minute = Math.min(59, Math.max(0, Number(mStr) || 0));
  const bodyText =
    counter.reminderMessage?.trim() ||
    (counter.mantraText ? counter.mantraText.split('\n')[0] : 'Time for your peaceful japa practice.');

  const scheduledIds: string[] = [];
  if (weekdays.length === 0 || weekdays.length >= 7) {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: counter.name,
        body: bodyText,
        data: { counterId: counter.id },
        sound: soundEnabled,
        categoryIdentifier: REMINDER_CATEGORY_ID,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: Platform.OS === 'android' ? 'japa-reminders' : undefined,
      },
    });
    scheduledIds.push(id);
    return scheduledIds;
  }

  for (const weekdayZeroIdx of weekdays) {
    const expoWeekday = Math.min(7, Math.max(1, weekdayZeroIdx + 1));
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: counter.name,
        body: bodyText,
        data: { counterId: counter.id },
        sound: soundEnabled,
        categoryIdentifier: REMINDER_CATEGORY_ID,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: expoWeekday,
        hour,
        minute,
        channelId: Platform.OS === 'android' ? 'japa-reminders' : undefined,
      },
    });
    scheduledIds.push(id);
  }
  return scheduledIds;
}

export async function scheduleCounterReminder(
  counter: Counter,
  soundEnabled: boolean = true
): Promise<string | null> {
  if (counter.notificationId) {
    await cancelCounterReminder(counter.notificationId);
  }

  if (!counter.reminderEnabled || !counter.reminderTime || counter.archived || Platform.OS === 'web') {
    return null;
  }

  const granted = await ensureNotificationPermissions();
  if (!granted) return null;

  try {
    const weekdays = Array.isArray(counter.reminderWeekdays) ? counter.reminderWeekdays : [0, 1, 2, 3, 4, 5, 6];
    const allIds: string[] = [];
    allIds.push(
      ...(await scheduleSingleTimeSlot(counter, counter.reminderTime, weekdays, soundEnabled))
    );
    if (counter.secondaryReminderTime) {
      allIds.push(
        ...(await scheduleSingleTimeSlot(
          counter,
          counter.secondaryReminderTime,
          weekdays,
          soundEnabled
        ))
      );
    }
    return allIds.length > 0 ? allIds.join(',') : null;
  } catch {
    return null;
  }
}

export async function scheduleSnoozeReminder(
  title: string,
  body: string,
  counterId: string,
  minutes: number = 10
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { counterId },
        sound: true,
        categoryIdentifier: REMINDER_CATEGORY_ID,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(60, minutes * 60),
        repeats: false,
      },
    });
  } catch {
    // Ignore scheduling failure
  }
}

export async function showPersistentSessionNotification(
  counter: Counter,
  currentBead: number,
  malasCompleted: number
): Promise<void> {
  if (Platform.OS === 'web') return;
  const granted = await ensureNotificationPermissions();
  if (!granted) return;
  await ensureNotificationCategories();
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ACTIVE_SESSION_NOTIF_ID,
      content: {
        title: `${counter.name} • ${currentBead}/${counter.beadsPerMala}`,
        body: `${malasCompleted} malas completed · Tap +1 Bead to count`,
        data: { counterId: counter.id },
        sticky: true,
        categoryIdentifier: SESSION_CATEGORY_ID,
        sound: false,
      },
      trigger: null,
    });
  } catch {
    // Ignore on unsupported targets
  }
}

export async function dismissPersistentSessionNotification(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.dismissNotificationAsync(ACTIVE_SESSION_NOTIF_ID);
  } catch {
    // Ignore
  }
}

export async function syncSpecialPracticeNotifications(opts: {
  streakReminderEnabled: boolean;
  panchangRemindersEnabled: boolean;
  soundEnabled: boolean;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(STREAK_GUARD_NOTIF_ID);
  } catch {
    // Not scheduled yet
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  for (const item of scheduled) {
    if (item.identifier.startsWith('japa-tithi-')) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
    }
  }

  if (!opts.streakReminderEnabled && !opts.panchangRemindersEnabled) return;
  const granted = await ensureNotificationPermissions();
  if (!granted) return;

  if (opts.streakReminderEnabled) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: STREAK_GUARD_NOTIF_ID,
        content: {
          title: 'Evening Japa Safeguard',
          body: 'Keep your daily streak glowing with a calm round of mantra sadhana.',
          sound: opts.soundEnabled,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 20,
          minute: 30,
          channelId: Platform.OS === 'android' ? 'japa-reminders' : undefined,
        },
      });
    } catch {
      // Ignore
    }
  }

  if (opts.panchangRemindersEnabled) {
    const todayStr = formatLocalDate();
    for (let i = 1; i <= 30; i++) {
      const dStr = addLocalDays(todayStr, i);
      const dt = parseLocalDate(dStr);
      const info = getOfflinePanchangInfo(dt);
      if (info.specialEvent === 'Ekadashi' || info.specialEvent === 'Purnima' || info.specialEvent === 'Amavasya') {
        const triggerDate = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 6, 30, 0);
        try {
          await Notifications.scheduleNotificationAsync({
            identifier: `japa-tithi-${dStr}`,
            content: {
              title: `${info.moonEmoji} ${info.paksha} ${info.specialEvent}`,
              body: `Sacred lunar tithi today — auspicious day for deeper japa.`,
              sound: opts.soundEnabled,
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: triggerDate,
            },
          });
        } catch {
          // Ignore individual scheduling errors
        }
      }
    }
  }
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore on unsupported targets
  }
}
