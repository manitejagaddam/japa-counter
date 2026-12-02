import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansGujarati_500Medium } from '@expo-google-fonts/noto-sans-gujarati/500Medium';
import { NotoSansKannada_500Medium } from '@expo-google-fonts/noto-sans-kannada/500Medium';
import { NotoSansMalayalam_500Medium } from '@expo-google-fonts/noto-sans-malayalam/500Medium';
import { NotoSansOriya_500Medium } from '@expo-google-fonts/noto-sans-oriya/500Medium';
import { NotoSansTamil_500Medium } from '@expo-google-fonts/noto-sans-tamil/500Medium';
import { NotoSansTelugu_500Medium } from '@expo-google-fonts/noto-sans-telugu/500Medium';
import { NotoSerifDevanagari_600SemiBold } from '@expo-google-fonts/noto-serif-devanagari/600SemiBold';
import { NotoSerifTelugu_600SemiBold } from '@expo-google-fonts/noto-serif-telugu/600SemiBold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, AppStateStatus, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BiometricLockGate } from '@/components/BiometricLockGate';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useJapaStore } from '@/store/useJapaStore';
import { initFeedbackAudio, configureFeedbackAudio } from '@/utils/feedback';
import {
  scheduleSnoozeReminder,
  showPersistentSessionNotification,
} from '@/utils/notifications';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const palette = useThemePalette();
  const router = useRouter();
  const segments = useSegments();

  const initialized = useJapaStore((s) => s.initialized);
  const onboardingCompleted = useJapaStore((s) => s.settings.onboardingCompleted);
  const biometricLockEnabled = useJapaStore((s) => s.settings.biometricLockEnabled);
  const chimeVolume = useJapaStore((s) => s.settings.chimeVolume);
  const playsInSilentMode = useJapaStore((s) => s.settings.playsInSilentMode);
  const initialize = useJapaStore((s) => s.initialize);
  const flushPendingWrites = useJapaStore((s) => s.flushPendingWrites);
  const refreshTodayDate = useJapaStore((s) => s.refreshTodayDate);

  const [fontsLoaded] = useFonts({
    NotoSansDevanagari_500Medium,
    NotoSerifDevanagari_600SemiBold,
    NotoSansTelugu_500Medium,
    NotoSerifTelugu_600SemiBold,
    NotoSansTamil_500Medium,
    NotoSansKannada_500Medium,
    NotoSansMalayalam_500Medium,
    NotoSansBengali_500Medium,
    NotoSansGujarati_500Medium,
    NotoSansOriya_500Medium,
  });

  useEffect(() => {
    void initialize();
    void initFeedbackAudio();
  }, [initialize]);

  useEffect(() => {
    void configureFeedbackAudio({ chimeVolume, playsInSilentMode });
  }, [chimeVolume, playsInSilentMode]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const actionId = response.actionIdentifier;
      const data = response.notification.request.content.data as { counterId?: string } | undefined;
      const targetId = data?.counterId;

      if (actionId === 'SNOOZE_10' && targetId) {
        const title = response.notification.request.content.title ?? 'Japa Reminder';
        const body = response.notification.request.content.body ?? 'Time for japa';
        void scheduleSnoozeReminder(title, body, targetId, 10);
      } else if (actionId === 'INCREMENT_BEAD' && targetId) {
        const res = useJapaStore.getState().tapCounter(targetId, 1);
        const updatedCounter = useJapaStore.getState().counters.find((c) => c.id === targetId);
        if (res && !res.blocked && updatedCounter) {
          void showPersistentSessionNotification(
            updatedCounter,
            res.progress.currentBead,
            res.progress.malasCompleted
          );
        }
      } else if (targetId && actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        router.push(`/counter/${targetId}`);
      }
    });
    return () => sub.remove();
  }, [router]);

  useEffect(() => {
    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void flushPendingWrites();
      } else if (nextState === 'active') {
        refreshTodayDate();
      }
    };
    const sub = AppState.addEventListener('change', handleAppState);
    return () => sub.remove();
  }, [flushPendingWrites, refreshTodayDate]);

  useEffect(() => {
    if (initialized && fontsLoaded) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [initialized, fontsLoaded]);

  useEffect(() => {
    if (!initialized || !fontsLoaded) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    } else if (onboardingCompleted && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [initialized, fontsLoaded, onboardingCompleted, segments, router]);

  if (!initialized || !fontsLoaded) {
    return (
      <View style={[styles.loading, { backgroundColor: palette.background }]} />
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style={palette.isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: palette.background },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          <Stack.Screen name="counter/[id]" />
          <Stack.Screen
            name="counter/form"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
        </Stack>
        <BiometricLockGate enabled={biometricLockEnabled} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loading: {
    flex: 1,
  },
});
