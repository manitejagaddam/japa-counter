import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { Counter } from '@/types/japa';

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
  weekdays: number[]
): Promise<string[]> {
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
        sound: true,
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
        sound: true,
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

export async function scheduleCounterReminder(counter: Counter): Promise<string | null> {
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
    allIds.push(...(await scheduleSingleTimeSlot(counter, counter.reminderTime, weekdays)));
    if (counter.secondaryReminderTime) {
      allIds.push(...(await scheduleSingleTimeSlot(counter, counter.secondaryReminderTime, weekdays)));
    }
    return allIds.length > 0 ? allIds.join(',') : null;
  } catch {
    return null;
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
