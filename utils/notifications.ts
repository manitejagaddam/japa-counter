import { Counter } from '@/types/japa';

export async function ensureNotificationPermissions(): Promise<boolean> {
  return false;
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
