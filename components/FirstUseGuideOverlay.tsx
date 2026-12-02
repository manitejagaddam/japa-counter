import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemePalette } from '@/hooks/useThemePalette';

interface FirstUseGuideOverlayProps {
  accentColor: string;
  onDismiss: () => void;
}

const GUIDE_TIPS = [
  {
    icon: 'finger-print-outline' as const,
    title: '1. Instant Tap Zone',
    body: 'Tap anywhere in the lower bead pad (or swipe / use volume keys) to count with haptic and audio feedback.',
  },
  {
    icon: 'options-outline' as const,
    title: '2. Customize & Lock',
    body: 'Use the top Lock button for Pocket Lock Mode (eyes-closed counting) and Options for Drone, Timers, & Display.',
  },
  {
    icon: 'checkmark-done-outline' as const,
    title: '3. Precision Dock & Log',
    body: 'Undo, Redo, adjust Step Size below, or tap Finish when chanting to record your mood & reflection.',
  },
];

export function FirstUseGuideOverlay({ accentColor, onDismiss }: FirstUseGuideOverlayProps) {
  const palette = useThemePalette();
  const [step, setStep] = useState(0);
  const current = GUIDE_TIPS[step];

  return (
    <View style={styles.backdrop}>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surfaceElevated, borderColor: accentColor },
        ]}>
        <View style={styles.topRow}>
          <View style={[styles.iconCircle, { backgroundColor: `${accentColor}1E` }]}>
            <Ionicons name={current.icon} size={22} color={accentColor} />
          </View>
          <Text style={[styles.stepPill, { color: accentColor }]}>
            Tip {step + 1} of {GUIDE_TIPS.length}
          </Text>
        </View>
        <Text style={[styles.title, { color: palette.text }]}>{current.title}</Text>
        <Text style={[styles.body, { color: palette.textSecondary }]}>{current.body}</Text>
        <View style={styles.btnRow}>
          <Pressable
            onPress={onDismiss}
            style={[styles.btn, { backgroundColor: palette.surfaceMuted }]}>
            <Text style={[styles.btnText, { color: palette.textSecondary }]}>Skip</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (step < GUIDE_TIPS.length - 1) {
                setStep((s) => s + 1);
              } else {
                onDismiss();
              }
            }}
            style={[styles.btn, { backgroundColor: accentColor }]}>
            <Text style={[styles.btnText, { color: '#FFFFFF' }]}>
              {step < GUIDE_TIPS.length - 1 ? 'Next' : 'Start Chanting'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 60,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 20,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPill: {
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
