import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { promptBiometricUnlock } from '@/utils/biometrics';

interface BiometricLockGateProps {
  enabled: boolean;
}

export function BiometricLockGate({ enabled }: BiometricLockGateProps) {
  const palette = useThemePalette();
  const { t } = useTranslation();

  const shouldLock = Platform.OS !== 'web' && enabled;
  const [unlocked, setUnlocked] = useState(!shouldLock);
  const promptingRef = useRef(false);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  const attemptUnlock = useCallback(async () => {
    if (!shouldLock || promptingRef.current) return;
    promptingRef.current = true;
    try {
      const ok = await promptBiometricUnlock(t('biometric_unlock_prompt'));
      if (ok) {
        setUnlocked(true);
      }
    } finally {
      promptingRef.current = false;
    }
  }, [shouldLock, t]);

  useEffect(() => {
    if (!shouldLock || unlocked) return;
    // Prompt on initial cold start when locked (and active)
    const timer = setTimeout(() => {
      if (AppState.currentState === 'active') {
        void attemptUnlock();
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [attemptUnlock, shouldLock, unlocked]);

  useEffect(() => {
    if (!shouldLock) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (nextState === 'background') {
        setUnlocked(false);
      } else if (prev === 'background' && nextState === 'active') {
        void attemptUnlock();
      }
    });
    return () => sub.remove();
  }, [attemptUnlock, shouldLock]);

  if (!shouldLock || unlocked) {
    return null;
  }

  return (
    <View style={[styles.overlay, { backgroundColor: palette.background }]}>
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={[styles.iconCircle, { backgroundColor: `${palette.accent}18` }]}>
          <Ionicons name="lock-closed" size={32} color={palette.accent} />
        </View>
        <Text style={[styles.title, { color: palette.text }]}>{t('app_name')}</Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
          {t('biometric_unlock_prompt')}
        </Text>
        <Pressable
          onPress={() => void attemptUnlock()}
          style={[styles.btn, { backgroundColor: palette.accent }]}>
          <Ionicons name="finger-print-outline" size={20} color="#FFFFFF" />
          <Text style={styles.btnText}>{t('biometric_unlock_btn')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    width: '100%',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
