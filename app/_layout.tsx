import {
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansDevanagari_700Bold,
} from '@expo-google-fonts/noto-sans-devanagari';
import {
  NotoSansTelugu_400Regular,
  NotoSansTelugu_500Medium,
  NotoSansTelugu_700Bold,
} from '@expo-google-fonts/noto-sans-telugu';
import { NotoSerifDevanagari_600SemiBold } from '@expo-google-fonts/noto-serif-devanagari';
import { NotoSerifTelugu_600SemiBold } from '@expo-google-fonts/noto-serif-telugu';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, AppStateStatus, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useJapaStore } from '@/store/useJapaStore';
import { initFeedbackAudio } from '@/utils/feedback';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const palette = useThemePalette();
  const router = useRouter();
  const segments = useSegments();

  const initialized = useJapaStore((s) => s.initialized);
  const onboardingCompleted = useJapaStore((s) => s.settings.onboardingCompleted);
  const initialize = useJapaStore((s) => s.initialize);
  const flushPendingWrites = useJapaStore((s) => s.flushPendingWrites);
  const refreshTodayDate = useJapaStore((s) => s.refreshTodayDate);

  const [fontsLoaded] = useFonts({
    NotoSansDevanagari_400Regular,
    NotoSansDevanagari_500Medium,
    NotoSansDevanagari_700Bold,
    NotoSerifDevanagari_600SemiBold,
    NotoSansTelugu_400Regular,
    NotoSansTelugu_500Medium,
    NotoSansTelugu_700Bold,
    NotoSerifTelugu_600SemiBold,
  });

  useEffect(() => {
    void initialize();
    void initFeedbackAudio();
  }, [initialize]);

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
