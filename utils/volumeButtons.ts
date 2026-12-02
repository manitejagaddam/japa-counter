import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

export type HardwareKeyName =
  | 'volume_up'
  | 'volume_down'
  | 'headset_hook'
  | 'media_play_pause';

interface JapaKeyEventNativeModule {
  setEnabled(enabled: boolean): void;
  addListener(eventType: string): void;
  removeListeners(count: number): void;
}

const nativeKeyModule = (
  Platform.OS === 'android' ? NativeModules.JapaKeyEvent : undefined
) as JapaKeyEventNativeModule | undefined;

export function isHardwareVolumeCountingSupported(): boolean {
  return Platform.OS === 'android' && Boolean(nativeKeyModule);
}

/**
 * Enables native hardware volume & media key interception while the counting
 * screen is mounted, and restores normal system volume controls on cleanup.
 * In Expo Go or Web (without custom native build), safely acts as a no-op.
 */
export function subscribeVolumeKeyCount(
  enabled: boolean,
  onPressCountKey: (keyName: HardwareKeyName) => void
): () => void {
  if (!enabled || Platform.OS !== 'android' || !nativeKeyModule) {
    return () => {};
  }

  nativeKeyModule.setEnabled(true);
  const emitter = new NativeEventEmitter(nativeKeyModule);
  const subscription = emitter.addListener(
    'JapaHardwareKey',
    (rawKeyName: unknown) => {
      onPressCountKey(rawKeyName as HardwareKeyName);
    }
  );

  return () => {
    subscription.remove();
    try {
      nativeKeyModule.setEnabled(false);
    } catch {
      // Ignore cleanup errors during app shutdown
    }
  };
}
