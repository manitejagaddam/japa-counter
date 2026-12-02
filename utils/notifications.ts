import { Linking } from 'react-native';
import { Counter } from '@/types/japa';

export async function ensureNotificationPermissions(): Promise<boolean> {
  return false;
}

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'web'> {
  return 'web';
}

export async function openAppNotificationSettings(): Promise<void> {
  await Linking.openSettings().catch(() => {});
}

export async function cancelCounterReminder(_notificationId: string | null): Promise<void> {
  // No-op on web
}

export async function scheduleCounterReminder(
  _counter: Counter,
  _soundEnabled: boolean = true
): Promise<string | null> {
  return null;
}

export async function scheduleSnoozeReminder(
  _title: string,
  _body: string,
  _counterId: string,
  _minutes: number = 10
): Promise<void> {
  // No-op on web
}

export async function showPersistentSessionNotification(
  _counter: Counter,
  _currentBead: number,
  _malasCompleted: number
): Promise<void> {
  // No-op on web
}

export async function dismissPersistentSessionNotification(): Promise<void> {
  // No-op on web
}

export async function syncSpecialPracticeNotifications(_opts: {
  streakReminderEnabled: boolean;
  panchangRemindersEnabled: boolean;
  soundEnabled: boolean;
}): Promise<void> {
  // No-op on web
}

export async function cancelAllReminders(): Promise<void> {
  // No-op on web
}
