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

export async function scheduleCounterReminder(_counter: Counter): Promise<string | null> {
  return null;
}

export async function cancelAllReminders(): Promise<void> {
  // No-op on web
}
