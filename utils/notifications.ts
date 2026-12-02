import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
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

export async function cancelCounterReminder(notificationId: string | null): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Already cancelled or expired
  }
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

  const [hStr, mStr] = counter.reminderTime.split(':');
  const hour = Math.min(23, Math.max(0, Number(hStr) || 7));
  const minute = Math.min(59, Math.max(0, Number(mStr) || 0));

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: counter.name,
        body:
          counter.reminderMessage?.trim() ||
          (counter.mantraText ? counter.mantraText.split('\n')[0] : 'Time for your peaceful japa practice.'),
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
    return id;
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
