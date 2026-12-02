import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

interface JapaProximityNativeModule {
  setEnabled(enabled: boolean): void;
  addListener(eventType: string): void;
  removeListeners(count: number): void;
}

interface JapaWidgetBridgeModule {
  updateWidgetData(
    counterId: string,
    counterName: string,
    mantraText: string,
    todayCount: number,
    todayMalas: number,
    beadsPerMala: number,
    streak: number
  ): void;
}

const proximityModule = (
  Platform.OS === 'android' ? NativeModules.JapaProximity : undefined
) as JapaProximityNativeModule | undefined;

const widgetBridge = (
  Platform.OS === 'android' ? NativeModules.JapaWidgetBridge : undefined
) as JapaWidgetBridgeModule | undefined;

export function isProximityCountingSupported(): boolean {
  return Platform.OS === 'android' && Boolean(proximityModule);
}

/**
 * Enables native Android proximity sensor wave counting while mounted on the
 * counting screen. Safely acts as a no-op on Web, iOS, or Expo Go.
 */
export function subscribeProximityCount(
  enabled: boolean,
  onWaveNear: () => void
): () => void {
  if (!enabled || Platform.OS !== 'android' || !proximityModule) {
    return () => {};
  }

  proximityModule.setEnabled(true);
  const emitter = new NativeEventEmitter(proximityModule);
  const subscription = emitter.addListener('JapaProximityNear', () => {
    onWaveNear();
  });

  return () => {
    subscription.remove();
    try {
      proximityModule.setEnabled(false);
    } catch {
      // Ignore cleanup errors
    }
  };
}

export interface WidgetSyncPayload {
  counterId: string;
  counterName: string;
  mantraText: string;
  todayCount: number;
  todayMalas: number;
  beadsPerMala: number;
  streak: number;
}

export function syncAndroidWidgetAndTile(payload: WidgetSyncPayload): void {
  if (Platform.OS !== 'android' || !widgetBridge) return;
  try {
    widgetBridge.updateWidgetData(
      payload.counterId,
      payload.counterName,
      payload.mantraText,
      payload.todayCount,
      payload.todayMalas,
      payload.beadsPerMala,
      payload.streak
    );
  } catch {
    // Ignore errors when native bridge isn't ready
  }
}
