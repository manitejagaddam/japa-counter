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
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, AppStateStatus, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BiometricLockGate } from '@/components/BiometricLockGate';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useJapaStore } from '@/store/useJapaStore';
import { initFeedbackAudio, configureFeedbackAudio } from '@/utils/feedback';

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
