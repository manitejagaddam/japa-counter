import Ionicons from '@expo/vector-icons/Ionicons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Accelerometer } from 'expo-sensors';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '@/components/ConfirmModal';
import { FirstUseGuideOverlay } from '@/components/FirstUseGuideOverlay';
import { MalaBeadsVisual } from '@/components/MalaBeadsVisual';
import { ProgressRing } from '@/components/ProgressRing';
import { getScriptFontFamily } from '@/constants/themes';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import { calculateCountsPerMinute, deriveProgress } from '@/utils/counting';
import { promptBiometricUnlock } from '@/utils/biometrics';
import { SessionMood } from '@/types/japa';
import { formatDuration } from '@/utils/date';
import {
  announceCountSpeech,
  playSoundInstant,
  startDroneLoop,
  stopDroneLoop,
  stopReferenceAudio,
  toggleReferenceAudio,
  triggerMalaCompleteHaptic,
  triggerMilestoneHaptic,
  triggerTapHaptic,
  updateDroneVolume,
} from '@/utils/feedback';
import { subscribeProximityCount } from '@/utils/nativeAddons';
import {
  dismissPersistentSessionNotification,
  showPersistentSessionNotification,
} from '@/utils/notifications';
import { shareSnapshotCard } from '@/utils/shareCard';
import { subscribeVolumeKeyCount } from '@/utils/volumeButtons';

const STEP_PRESETS = [1, 2, 3, 5, 11];
const lastTapByCounter = new Map<string, number>();
let lastShakeTriggerMs = 0;

function canPassShakeCooldown(): boolean {
  const now = Date.now();
  if (now - lastShakeTriggerMs < 950) return false;
  lastShakeTriggerMs = now;
  return true;
}

function canPassTapDebounce(counterId: string, minMs: number): boolean {
  const now = Date.now();
  const prev = lastTapByCounter.get(counterId) ?? 0;
  if (now - prev < minMs) return false;
  lastTapByCounter.set(counterId, now);
  return true;
}

interface SessionTimerCellProps {
  active: boolean;
  paused: boolean;
  sessionCount: number;
  seconds: number;
  cpm: number;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  cpmUnit: string;
  sessionLabel: string;
}

const SessionTimerCell = React.memo(function SessionTimerCell({
  active,
  paused,
  sessionCount,
  seconds,
  cpm,
  accentColor,
  textColor,
  mutedColor,
  cpmUnit,
  sessionLabel,
}: SessionTimerCellProps) {
  return (
    <View style={styles.sessionPillInner}>
      <View
        style={[
          styles.sessionDot,
          { backgroundColor: sessionCount > 0 && active && !paused ? accentColor : mutedColor },
        ]}
      />
      <Text style={[styles.sessionPillText, { color: textColor }]}>
        {sessionLabel}: {sessionCount}
      </Text>
      <Text style={[styles.sessionPillSep, { color: mutedColor }]}>•</Text>
      <Text style={[styles.sessionPillText, { color: paused ? accentColor : mutedColor }]}>
        {paused ? 'PAUSED' : formatDuration(seconds)}
        {!paused && cpm > 0 ? ` (${cpm}${cpmUnit})` : ''}
      </Text>
    </View>
  );
});

export default function CountingScreen() {
  const { id, quickTap } = useLocalSearchParams<{ id: string; quickTap?: string }>();
  const router = useRouter();
  const palette = useThemePalette();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const counter = useJapaStore((s) => s.counters.find((c) => c.id === id));
  const todayCount = useJapaStore(
    (s) =>
      (id ? s.dailyLogs.find((l) => l.counterId === id && l.date === s.todayDate)?.count : 0) ?? 0
  );
  const settings = useJapaStore((s) => s.settings);
  const canUndo = useJapaStore(
    (s) => ((id ? s.undoStackByCounter[id]?.length : 0) ?? 0) > 0
  );
  const canRedo = useJapaStore(
    (s) => ((id ? s.redoStackByCounter[id]?.length : 0) ?? 0) > 0
  );
  const isPausedAtMala = useJapaStore((s) => (id ? Boolean(s.pausedAtMalaByCounter[id]) : false));

  const tapCounter = useJapaStore((s) => s.tapCounter);
  const resumeFromMalaPause = useJapaStore((s) => s.resumeFromMalaPause);
  const undoLastTap = useJapaStore((s) => s.undoLastTap);
  const redoLastTap = useJapaStore((s) => s.redoLastTap);
  const resetCurrentMala = useJapaStore((s) => s.resetCurrentMala);
  const resetCounterTotal = useJapaStore((s) => s.resetCounterTotal);
  const setCounterTotalCount = useJapaStore((s) => s.setCounterTotalCount);
  const adjustCounterCount = useJapaStore((s) => s.adjustCounterCount);
  const updateCounter = useJapaStore((s) => s.updateCounter);
  const updateSettings = useJapaStore((s) => s.updateSettings);
  const finishSessionLog = useJapaStore((s) => s.finishSessionLog);
  const flushPendingWrites = useJapaStore((s) => s.flushPendingWrites);

  // Session metrics
  const [sessionCount, setSessionCount] = useState(0);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [sessionStartedAt, setSessionStartedAt] = useState(() => new Date().toISOString());
  const [sessionPaused, setSessionPaused] = useState(false);
  const [timerResetKey, setTimerResetKey] = useState(0);
  const [sessionFinishOpen, setSessionFinishOpen] = useState(false);
  const [sessionMood, setSessionMood] = useState<SessionMood | null>('peaceful');
  const [sessionNote, setSessionNote] = useState('');
  const [goalReachedBanner, setGoalReachedBanner] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString(undefined, {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: settings.timeFormat !== '24h',
    })
  );

  // Modes & overlays
  const [fullScreen, setFullScreen] = useState(false);
  const [lockMode, setLockMode] = useState(false);
  const [liveTapRatio, setLiveTapRatio] = useState<number | null>(null);
  const dragStartRatio = useSharedValue(settings.tapAreaRatio ?? 0.66);
  const [unlockProgress, setUnlockProgress] = useState(0);
  const unlockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hardwareTapRef = useRef<() => void>(() => {});
  const hardwareResetRef = useRef<() => void>(() => {});
  const progressSnapshotRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const [displaySheetOpen, setDisplaySheetOpen] = useState(false);
  const [countdownTargetMin, setCountdownTargetMin] = useState<number | null>(null);
  const [countdownSecLeft, setCountdownSecLeft] = useState<number | null>(null);
  const [intervalBellMin, setIntervalBellMin] = useState<number | null>(null);
  const [timerDoneBanner, setTimerDoneBanner] = useState(false);
  const [refPlaying, setRefPlaying] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualValue, setManualValue] = useState('');
  const [jumpBeadValue, setJumpBeadValue] = useState('');
  const [stepModalOpen, setStepModalOpen] = useState(false);
  const [customStepInput, setCustomStepInput] = useState('');
  const [confirmResetMalaOpen, setConfirmResetMalaOpen] = useState(false);
  const [confirmResetAllOpen, setConfirmResetAllOpen] = useState(false);

  const [malaBannerCount, setMalaBannerCount] = useState<number | null>(null);
  const [milestoneReached, setMilestoneReached] = useState<number | null>(null);
  const holdDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdRepeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const swipeTriggered = useSharedValue(false);

  // Reanimated feedback values
  const tapScale = useSharedValue(1);
  const rippleScale = useSharedValue(0.85);
  const rippleOpacity = useSharedValue(0);
  const auraScale = useSharedValue(0.9);
  const auraOpacity = useSharedValue(0);

  // Keep awake synchronization
  const wakeActiveRef = useRef(false);
  useEffect(() => {
    const tag = 'japa-counting-screen';
    let cancelled = false;

    if (settings.keepScreenAwake) {
      void activateKeepAwakeAsync(tag)
        .then(() => {
          if (!cancelled) {
            wakeActiveRef.current = true;
          } else {
            void deactivateKeepAwake(tag).catch(() => {});
          }
        })
        .catch(() => {});
    } else if (wakeActiveRef.current) {
      wakeActiveRef.current = false;
      void deactivateKeepAwake(tag).catch(() => {});
    }

    return () => {
      cancelled = true;
      if (wakeActiveRef.current) {
        wakeActiveRef.current = false;
        void deactivateKeepAwake(tag).catch(() => {});
      }
    };
  }, [settings.keepScreenAwake]);

  // Background Tanpura / Om Drone loop synchronization
  useEffect(() => {
    if (settings.droneSound !== 'none') {
      startDroneLoop(settings.droneSound, settings.droneVolume);
    } else {
      stopDroneLoop();
    }
    return () => {
      stopDroneLoop();
    };
  }, [settings.droneSound, settings.droneVolume]);

  // Clock & session elapsed seconds tracker (syncs ETA calculation cleanly)
  useEffect(() => {
    const updateClock = () =>
      setClockText(
        new Date().toLocaleTimeString(undefined, {
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: settings.timeFormat !== '24h',
        })
      );
    updateClock();
    const clockTimer = setInterval(updateClock, 30000);
    return () => clearInterval(clockTimer);
  }, [settings.timeFormat]);

  // Independent interval bell timer during practice (e.g. every 1 / 3 / 5 minutes)
  useEffect(() => {
    if (!intervalBellMin || lockMode || isPausedAtMala || sessionPaused) return;
    const intervalTimer = setInterval(() => {
      playSoundInstant('bowl');
      if (counter?.hapticsEnabled) {
        triggerTapHaptic('medium');
      }
    }, intervalBellMin * 60 * 1000);
    return () => clearInterval(intervalTimer);
  }, [intervalBellMin, lockMode, isPausedAtMala, sessionPaused, counter?.hapticsEnabled]);

  const quickTapHandledRef = useRef(false);
  useEffect(() => {
    if (quickTap === '1' && counter?.id && !quickTapHandledRef.current) {
      quickTapHandledRef.current = true;
      hardwareTapRef.current();
    }
  }, [quickTap, counter?.id]);

  useEffect(() => {
    if (lockMode || isPausedAtMala || sessionPaused || sessionCount <= 0) return;
    const timer = setInterval(() => {
      setSessionSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockMode, isPausedAtMala, sessionPaused, sessionCount]);

  // Guided tempo pacing chime / auto-counter while actively chanting
  useEffect(() => {
    const intervalSec = counter?.pacingIntervalSec;
    if (!intervalSec || intervalSec < 1 || lockMode || isPausedAtMala || sessionPaused) return;
    const timer = setInterval(() => {
      if (counter?.autoCountEnabled) {
        hardwareTapRef.current();
      } else if (counter?.soundEnabled && settings.tapSound !== 'none') {
        playSoundInstant(settings.tapSound);
      } else if (counter?.hapticsEnabled) {
        triggerTapHaptic('light');
      }
    }, intervalSec * 1000);
    return () => clearInterval(timer);
  }, [
    counter?.pacingIntervalSec,
    counter?.autoCountEnabled,
    counter?.soundEnabled,
    counter?.hapticsEnabled,
    settings.tapSound,
    lockMode,
    isPausedAtMala,
    sessionPaused,
  ]);

  useEffect(() => {
    if (malaBannerCount === null) return;
    const t = setTimeout(() => setMalaBannerCount(null), 2600);
    return () => clearTimeout(t);
  }, [malaBannerCount]);

  // Flush pending SQLite count writes and release audio on unmount
  useEffect(() => {
    return () => {
      void flushPendingWrites();
      stopDroneLoop();
      stopReferenceAudio();
      void dismissPersistentSessionNotification();
      if (unlockIntervalRef.current) clearInterval(unlockIntervalRef.current);
      if (holdDelayRef.current) clearTimeout(holdDelayRef.current);
      if (holdRepeatRef.current) clearInterval(holdRepeatRef.current);
    };
  }, [flushPendingWrites]);

  // Timed Japa session countdown timer
  useEffect(() => {
    if (
      countdownSecLeft === null ||
      countdownSecLeft <= 0 ||
      lockMode ||
      isPausedAtMala ||
      sessionPaused
    ) {
      return;
    }
    const timer = setInterval(() => {
      setCountdownSecLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          const chime = settings.completionSound === 'none' ? 'bowl' : settings.completionSound;
          playSoundInstant(chime);
          if (counter?.hapticsEnabled) {
            triggerMalaCompleteHaptic();
          }
          setTimerDoneBanner(true);
          setTimeout(() => setTimerDoneBanner(false), 4000);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [
    countdownSecLeft,
    lockMode,
    isPausedAtMala,
    sessionPaused,
    settings.completionSound,
    counter?.hapticsEnabled,
  ]);

  const progress = useMemo(() => {
    if (!counter) return deriveProgress(0, 108);
    return deriveProgress(counter.totalCount, counter.beadsPerMala);
  }, [counter]);

  const mantraLineCount = counter?.mantraText
    ? Math.max(1, counter.mantraText.split('\n').filter((l) => l.trim()).length)
    : 1;

  const isMultiLineMantra = !counter?.namavaliMode && mantraLineCount >= 3;

  const mantraDisplayFontSize =
    !counter?.namavaliMode && mantraLineCount >= 5
      ? Math.min(settings.mantraFontSize, 17)
      : isMultiLineMantra
        ? Math.min(settings.mantraFontSize, 20)
        : settings.mantraFontSize;

  const defaultTapRatio = isMultiLineMantra ? 0.58 : 0.66;
  const userRatio =
    settings.tapAreaRatio === 0.66 && isMultiLineMantra
      ? 0.58
      : (settings.tapAreaRatio ?? defaultTapRatio);

  const activeTapRatio = Math.min(
    0.8,
    Math.max(0.42, liveTapRatio ?? userRatio)
  );
  const isLandscape = width > height + 40;

  const ringSize = useMemo(() => {
    const baseScale = settings.tapButtonShape === 'compact' ? 0.8 : 1;
    if (isLandscape) {
      const usableLand = Math.min(height - (fullScreen ? 88 : 152), width * 0.44, 260);
      return Math.max(128, Math.round(usableLand * baseScale));
    }
    const maxW = Math.min(width - 56, 296);
    const reservedChrome = fullScreen ? 100 : 215;
    const usableLower = Math.max(185, (height - reservedChrome) * activeTapRatio - 88);
    return Math.max(146, Math.min(maxW, Math.round(usableLower * baseScale)));
  }, [width, height, fullScreen, activeTapRatio, isLandscape, settings.tapButtonShape]);

  const heroFontSize = Math.max(36, Math.round(ringSize * 0.22));
  const heroLineHeight = Math.round(heroFontSize * 1.12);
  const targetFontSize = Math.max(14, Math.round(ringSize * 0.074));

  const dividerPanGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY([-6, 6])
    .onStart(() => {
      dragStartRatio.set(liveTapRatio ?? userRatio);
    })
    .onUpdate((e) => {
      const usableHeight = Math.max(320, height - 140);
      const next = dragStartRatio.get() - e.translationY / usableHeight;
      setLiveTapRatio(Math.min(0.8, Math.max(0.42, Number(next.toFixed(3)))));
    })
    .onEnd((e) => {
      const usableHeight = Math.max(320, height - 140);
      const next = dragStartRatio.get() - e.translationY / usableHeight;
      const clamped = Math.min(0.8, Math.max(0.42, Number(next.toFixed(2))));
      setLiveTapRatio(null);
      void updateSettings({ tapAreaRatio: clamped });
    });

  const performTap = (allowWhenLocked = false, bypassDebounce = false) => {
    if (!counter || !id || (lockMode && !allowWhenLocked) || (sessionPaused && !allowWhenLocked)) {
      return;
    }

    const minDebounce = bypassDebounce ? 40 : Math.max(35, settings.tapDebounceMs ?? 60);
    if (!canPassTapDebounce(id, minDebounce)) {
      return;
    }

    const prevBead = progress.currentBead;
    const result = tapCounter(id);
    if (!result || result.blocked) return;

    setSessionCount((prev) => prev + result.actualDelta);

    // Goal-reached celebration banner when crossing daily target mid-session
    if (counter.dailyGoalMalas && counter.dailyGoalMalas > 0) {
      const dailyTargetCount = counter.dailyGoalMalas * Math.max(1, counter.beadsPerMala);
      if (todayCount < dailyTargetCount && todayCount + result.actualDelta >= dailyTargetCount) {
        setGoalReachedBanner(true);
        setTimeout(() => setGoalReachedBanner(false), 3200);
      }
    }

    // Quarter / Half-Mala optional tick chime
    const nextBead = result.progress.currentBead;
    const quarterMarks =
      result.progress.beadsPerMala >= 12
        ? [
            Math.round(result.progress.beadsPerMala * 0.25),
            Math.round(result.progress.beadsPerMala * 0.5),
            Math.round(result.progress.beadsPerMala * 0.75),
          ]
        : [];
    const hitQuarterMark =
      !result.malaCompletedNow &&
      settings.quarterChimeEnabled &&
      quarterMarks.some((m) => prevBead < m && nextBead >= m);

    // Instant <50ms tactile + sound feedback
    const quietMuted = Boolean(settings.quietRespectDnd);
    const voiceEvery = settings.voiceAnnounceInterval ?? 0;
    if (result.malaCompletedNow) {
      if (voiceEvery > 0 && !quietMuted) {
        announceCountSpeech(`${result.progress.malasCompleted} mala complete`);
      }
      if (counter.hapticsEnabled) {
        if (result.milestoneHit) {
          triggerMilestoneHaptic();
        } else {
          triggerMalaCompleteHaptic();
        }
      }
      if (counter.bellOnCompletion && !quietMuted) {
        const bellChoice =
          settings.completionSound === 'none' ? 'bell' : settings.completionSound;
        playSoundInstant(bellChoice);
      }

      if (!settings.reduceMotion) {
        auraScale.set(0.92);
        auraOpacity.set(0.7);
        auraScale.set(withTiming(1.16, { duration: 680, easing: Easing.out(Easing.cubic) }));
        auraOpacity.set(withTiming(0, { duration: 700 }));
      }

      setMalaBannerCount(result.progress.malasCompleted);

      if (result.milestoneHit) {
        setMilestoneReached(result.milestoneHit);
      }
    } else if (hitQuarterMark) {
      if (counter.hapticsEnabled) {
        triggerTapHaptic('heavy');
      }
      if (counter.soundEnabled && !quietMuted) {
        playSoundInstant('bowl');
      }
    } else {
      if (counter.hapticsEnabled) {
        triggerTapHaptic(settings.hapticIntensity);
      }
      if (counter.soundEnabled && settings.tapSound !== 'none' && !quietMuted) {
        playSoundInstant(settings.tapSound);
      }
      if (voiceEvery > 0 && nextBead > 0 && nextBead % voiceEvery === 0 && !quietMuted) {
        announceCountSpeech(String(nextBead));
      }
    }

    if (!settings.reduceMotion) {
      tapScale.set(
        withSequence(
          withTiming(0.955, { duration: 55 }),
          withSpring(1, { damping: 14, stiffness: 320 })
        )
      );
      rippleScale.set(0.88);
      rippleOpacity.set(0.25);
      rippleScale.set(withTiming(1.08, { duration: 240, easing: Easing.out(Easing.quad) }));
      rippleOpacity.set(withTiming(0, { duration: 240 }));
    }
  };

  const clearHoldTimers = () => {
    if (holdDelayRef.current) {
      clearTimeout(holdDelayRef.current);
      holdDelayRef.current = null;
    }
    if (holdRepeatRef.current) {
      clearInterval(holdRepeatRef.current);
      holdRepeatRef.current = null;
    }
  };

  const handleTap = () => {
    if (settings.swipeToCount) return;
    performTap(false);
    if (settings.holdToRepeat && !lockMode && !sessionPaused) {
      clearHoldTimers();
      holdDelayRef.current = setTimeout(() => {
        holdRepeatRef.current = setInterval(() => {
          performTap(false, true);
        }, 360);
      }, 520);
    }
  };

  const swipeCountGesture = Gesture.Pan()
    .runOnJS(true)
    .enabled(Boolean(settings.swipeToCount))
    .onStart(() => {
      swipeTriggered.set(false);
    })
    .onUpdate((e) => {
      if (!swipeTriggered.get() && (e.translationY <= -32 || e.translationX >= 32)) {
        swipeTriggered.set(true);
        performTap(false, true);
      }
    });

  // Keep hardware key listener wired to the latest tap handler (works even in Pocket Lock Mode)
  useEffect(() => {
    hardwareTapRef.current = () => {
      performTap(true);
    };
    hardwareResetRef.current = () => {
      if (!counter || counter.locked || lockMode) return;
      setConfirmResetMalaOpen(true);
    };
  });

  // Accelerometer Shake-to-Count / Shake-to-Reset (native)
  useEffect(() => {
    const shakeMode = settings.shakeAction ?? 'none';
    if (Platform.OS === 'web' || shakeMode === 'none' || !counter?.id || lockMode) return;
    let active = true;
    try {
      Accelerometer.setUpdateInterval(160);
      const sub = Accelerometer.addListener(({ x, y, z }) => {
        if (!active) return;
        const gForce = Math.sqrt(x * x + y * y + z * z);
        if (gForce > 2.25 && canPassShakeCooldown()) {
          if (shakeMode === 'count') {
            hardwareTapRef.current();
          } else if (shakeMode === 'reset') {
            hardwareResetRef.current();
          }
        }
      });
      return () => {
        active = false;
        sub.remove();
      };
    } catch {
      return;
    }
  }, [settings.shakeAction, counter?.id, lockMode]);

  // Persistent session notification (+1 Bead / live count) sync
  useEffect(() => {
    if (Platform.OS === 'web' || !counter) return;
    if (settings.persistentSessionNotification) {
      void showPersistentSessionNotification(counter, progress.currentBead, progress.malasCompleted);
    } else {
      void dismissPersistentSessionNotification();
    }
  }, [
    settings.persistentSessionNotification,
    counter,
    progress.currentBead,
    progress.malasCompleted,
  ]);

  const activeCounterId = counter?.id;
  useEffect(() => {
    if (!activeCounterId || !id || !settings.volumeButtonCounting) return;
    return subscribeVolumeKeyCount(true, () => {
      hardwareTapRef.current();
    });
  }, [activeCounterId, id, settings.volumeButtonCounting]);

  useEffect(() => {
    if (!activeCounterId || !id || !settings.proximityCounting) return;
    return subscribeProximityCount(true, () => {
      hardwareTapRef.current();
    });
  }, [activeCounterId, id, settings.proximityCounting]);

  const tapAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: tapScale.value }],
  }));

  const rippleAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: rippleScale.value }],
    opacity: rippleOpacity.value,
  }));

  const auraAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: auraScale.value }],
    opacity: auraOpacity.value,
  }));

  const startUnlockHold = () => {
    if (unlockIntervalRef.current) clearInterval(unlockIntervalRef.current);
    const start = Date.now();
    const duration = 1200;
    unlockIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(1, elapsed / duration);
      setUnlockProgress(pct);
      if (pct >= 1) {
        if (unlockIntervalRef.current) clearInterval(unlockIntervalRef.current);
        unlockIntervalRef.current = null;
        setLockMode(false);
        setUnlockProgress(0);
        triggerTapHaptic('medium');
      }
    }, 30);
  };

  const cancelUnlockHold = () => {
    if (unlockIntervalRef.current) {
      clearInterval(unlockIntervalRef.current);
      unlockIntervalRef.current = null;
    }
    setUnlockProgress(0);
  };

  if (!counter) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
        <View style={styles.missingWrap}>
          <Pressable onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={24} color={palette.text} />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const counterColor = counter.color || palette.accent;
  const sessionCpm = calculateCountsPerMinute(sessionCount, sessionSeconds);
  const etaSeconds =
    sessionCpm > 0 && progress.remainingInMala > 0
      ? Math.round((progress.remainingInMala / sessionCpm) * 60)
      : 0;
  const sessionMalas = Math.floor(sessionCount / Math.max(1, progress.beadsPerMala));

  const getMantraFontFamily = (sample: string) => {
    if (settings.fontStyle === 'mono') {
      return Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
    }
    return getScriptFontFamily(sample, settings.fontStyle === 'sans' ? 'sans' : 'serif');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
      {/* Top Header */}
      {!fullScreen ? (
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            onPress={() => router.back()}
            style={[styles.iconBtn, { backgroundColor: palette.surfaceMuted }]}>
            <Ionicons name="chevron-back" size={22} color={palette.text} />
          </Pressable>

          <View style={styles.headerCenter}>
            <View style={styles.headerTitleRow}>
              <View style={[styles.headerColorDot, { backgroundColor: counterColor }]} />
              <Text style={[styles.counterName, { color: palette.text }]} numberOfLines={1}>
                {counter.name}
              </Text>
              {counter.locked ? (
                <Ionicons name="lock-closed" size={13} color={palette.textMuted} />
              ) : null}
            </View>
            <Text style={[styles.headerClockText, { color: palette.textMuted }]} numberOfLines={1}>
              {clockText}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('lock_mode_active')}
              hitSlop={4}
              onPress={() => setLockMode(true)}
              style={[styles.iconBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons name="lock-closed-outline" size={19} color={palette.textSecondary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Display options"
              hitSlop={4}
              onPress={() => setDisplaySheetOpen(true)}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: settings.keepScreenAwake
                    ? `${counterColor}22`
                    : palette.surfaceMuted,
                },
              ]}>
              <Ionicons
                name="options-outline"
                size={19}
                color={settings.keepScreenAwake ? counterColor : palette.textSecondary}
              />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.fullScreenTopBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('fullscreen_exit')}
            onPress={() => setFullScreen(false)}
            style={[
              styles.exitPill,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            <Ionicons name="contract-outline" size={16} color={palette.textSecondary} />
            <Text style={[styles.exitPillText, { color: palette.textSecondary }]}>
              {t('fullscreen_exit')}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Main Split Content (Portrait vertical or Landscape side-by-side) */}
      <View style={[styles.mainContentArea, isLandscape && styles.mainContentLandscape]}>
      {/* Upper: Prominent Mantra Display */}
      <View
        style={[
          styles.mantraSection,
          isLandscape
            ? { flex: 0.42, borderBottomWidth: 0, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: `${palette.border}88` }
            : {
                flex: Math.max(0.22, 1 - activeTapRatio),
                borderBottomColor: !fullScreen ? `${palette.border}88` : 'transparent',
              },
        ]}>
        <ScrollView
          nestedScrollEnabled
          contentContainerStyle={[
            styles.mantraScroll,
            (isMultiLineMantra || (settings.showMeaning && Boolean(counter.meaning))) && {
              justifyContent: 'flex-start',
            },
          ]}
          showsVerticalScrollIndicator={false}>
          {counter.mantraText ? (
            counter.namavaliMode ? (
              (() => {
                const lines = counter.mantraText
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean);
                if (lines.length > 1) {
                  const activeLine = lines[progress.currentBead % lines.length];
                  const nextLine = lines[(progress.currentBead + 1) % lines.length];
                  return (
                    <View style={styles.namavaliWrap}>
                      <Text style={[styles.namavaliIdx, { color: counterColor }]}>
                        #{(progress.currentBead % lines.length) + 1} / {lines.length}
                      </Text>
                      <Text
                        style={[
                          styles.mantraText,
                          {
                            color: palette.text,
                            fontFamily: getMantraFontFamily(activeLine),
                            fontSize: settings.mantraFontSize,
                            lineHeight: Math.round(settings.mantraFontSize * 1.42),
                          },
                        ]}>
                        {activeLine}
                      </Text>
                      <Text
                        style={[
                          styles.namavaliNext,
                          {
                            color: palette.textMuted,
                            fontFamily: getScriptFontFamily(nextLine, 'sans'),
                          },
                        ]}
                        numberOfLines={1}>
                        {nextLine}
                      </Text>
                    </View>
                  );
                }
                return (
                  <Text
                    style={[
                      styles.mantraText,
                      {
                        color: palette.text,
                        fontFamily: getMantraFontFamily(counter.mantraText),
                        fontSize: settings.mantraFontSize,
                        lineHeight: Math.round(settings.mantraFontSize * 1.42),
                      },
                    ]}>
                    {counter.mantraText}
                  </Text>
                );
              })()
            ) : (
              <Text
                style={[
                  styles.mantraText,
                  {
                    color: palette.text,
                    fontFamily: getMantraFontFamily(counter.mantraText),
                    fontSize: mantraDisplayFontSize,
                    lineHeight: Math.round(
                      mantraDisplayFontSize * (isMultiLineMantra ? 1.32 : 1.42)
                    ),
                  },
                ]}>
                {counter.mantraText}
              </Text>
            )
          ) : (
            <Text style={[styles.mantraFallback, { color: palette.text }]}>{counter.name}</Text>
          )}

          {settings.showTransliteration && counter.transliteration ? (
            <Text style={[styles.transliteration, { color: counterColor }]}>
              {counter.transliteration}
            </Text>
          ) : null}

          {settings.showMeaning && counter.meaning ? (
            <Text style={[styles.meaning, { color: palette.textSecondary }]}>
              {counter.meaning}
            </Text>
          ) : null}

          <View style={styles.mantraExtraPills}>
            {counter.dedicationText ? (
              <View
                style={[
                  styles.refAudioPill,
                  { backgroundColor: `${counterColor}14`, borderColor: `${counterColor}36` },
                ]}>
                <Ionicons name="flower-outline" size={14} color={counterColor} />
                <Text
                  style={[styles.refAudioText, { color: counterColor }]}
                  numberOfLines={1}>
                  {counter.dedicationText}
                </Text>
              </View>
            ) : null}

            {counter.referenceAudioUri ? (
              <Pressable
                onPress={() => {
                  const playing = toggleReferenceAudio(counter.referenceAudioUri!);
                  setRefPlaying(playing);
                }}
                style={[
                  styles.refAudioPill,
                  { backgroundColor: `${counterColor}1A`, borderColor: `${counterColor}40` },
                ]}>
                <Ionicons
                  name={refPlaying ? 'pause' : 'volume-medium'}
                  size={15}
                  color={counterColor}
                />
                <Text style={[styles.refAudioText, { color: counterColor }]}>
                  {refPlaying ? t('ref_audio_stop') : t('ref_audio_play')}
                </Text>
              </Pressable>
            ) : null}

            {counter.notes ? (
              <Pressable
                onPress={() => setNotesExpanded((v) => !v)}
                style={[
                  styles.refAudioPill,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}>
                <Ionicons name="document-text-outline" size={14} color={palette.textSecondary} />
                <Text style={[styles.refAudioText, { color: palette.textSecondary }]}>
                  {t('notes_label').split(' (')[0]}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {notesExpanded && counter.notes ? (
            <View
              style={[
                styles.notesBox,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text style={[styles.notesText, { color: palette.textSecondary }]}>
                {counter.notes}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </View>

      {/* Draggable Height Handle */}
      {!fullScreen && !isLandscape ? (
        <GestureDetector gesture={dividerPanGesture}>
          <View style={styles.heightHandleWrap}>
            <View style={[styles.heightHandleBar, { backgroundColor: palette.border }]} />
          </View>
        </GestureDetector>
      ) : null}

      {/* Lower: Huge Tap Area + Visual Mala / Ring + Stats */}
      <View
        ref={progressSnapshotRef}
        collapsable={false}
        style={[styles.lowerZone, { flex: isLandscape ? 0.58 : activeTapRatio }]}>
        {/* Futuristic 3-Metric HUD */}
        <View
          style={[
            styles.statsStrip,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: counterColor }]}>
              {progress.malasCompleted}
            </Text>
            <Text style={[styles.statLbl, { color: palette.textMuted }]}>
              {progress.malasCompleted === 1 ? t('mala_label') : t('malas_label')}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: palette.text }]}>{todayCount}</Text>
            <Text style={[styles.statLbl, { color: palette.textMuted }]}>
              {t('today_label')}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('manual_edit_title')}
            onPress={() => {
              if (counter.locked) {
                Alert.alert(counter.name, 'Counter is locked. Unlock from Home or Edit to change count.');
                return;
              }
              setManualValue(String(counter.totalCount));
              setJumpBeadValue(String(progress.currentBead));
              setManualModalOpen(true);
            }}
            style={styles.statCell}>
            <View style={styles.statEditableRow}>
              <Text style={[styles.statVal, { color: palette.text }]}>{counter.totalCount}</Text>
              <Ionicons name="pencil" size={11} color={palette.textMuted} />
            </View>
            <Text style={[styles.statLbl, { color: palette.textMuted }]}>
              {t('total_label')}
            </Text>
          </Pressable>
        </View>

        {/* Huge Instant Tap Surface */}
        <GestureDetector gesture={swipeCountGesture}>
          <View style={styles.tapPadWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${counter.name}, ${progress.currentBead} of ${progress.beadsPerMala}. ${t('tap_to_count')}`}
              onPressIn={handleTap}
              onPressOut={clearHoldTimers}
              style={[
                styles.tapSurface,
                {
                  backgroundColor: palette.surface,
                  borderColor: `${counterColor}2E`,
                },
              ]}>
          {/* Subtle mala completion / timer completion / goal reached banner */}
          {malaBannerCount !== null ? (
            <View
              style={[
                styles.malaToast,
                { backgroundColor: `${counterColor}1E`, borderColor: counterColor },
              ]}>
              <Ionicons name="sparkles" size={15} color={counterColor} />
              <Text style={[styles.malaToastText, { color: counterColor }]}>
                {counter.completionMessage
                  ? `${t('mala_complete_toast', { count: malaBannerCount })} · ${counter.completionMessage}`
                  : t('mala_complete_toast', { count: malaBannerCount })}
              </Text>
            </View>
          ) : goalReachedBanner ? (
            <View
              style={[
                styles.malaToast,
                { backgroundColor: `${palette.success}1E`, borderColor: palette.success },
              ]}>
              <Ionicons name="trophy-outline" size={15} color={palette.success} />
              <Text style={[styles.malaToastText, { color: palette.success }]}>
                Daily goal reached ({counter.dailyGoalMalas} malas)
              </Text>
            </View>
          ) : timerDoneBanner ? (
            <View
              style={[
                styles.malaToast,
                { backgroundColor: `${counterColor}1E`, borderColor: counterColor },
              ]}>
              <Ionicons name="timer-outline" size={15} color={counterColor} />
              <Text style={[styles.malaToastText, { color: counterColor }]}>
                Timed session complete{countdownTargetMin ? ` (${countdownTargetMin}m)` : ''}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.visualContainer,
              { width: ringSize, height: ringSize },
              settings.tapButtonShape === 'orb' && {
                borderRadius: ringSize / 2,
                backgroundColor: `${counterColor}12`,
                borderWidth: 2,
                borderColor: `${counterColor}48`,
              },
            ]}>
            {/* Sacred Counter Watermark Background */}
            {counter.backgroundTint === 'lotus' ? (
              <Text
                pointerEvents="none"
                style={[styles.watermarkSymbol, { opacity: 0.08, fontSize: ringSize * 0.56 }]}>
                🪷
              </Text>
            ) : counter.backgroundTint === 'mandala' ? (
              <Svg
                pointerEvents="none"
                width={ringSize}
                height={ringSize}
                style={styles.watermarkSvg}>
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringSize * 0.34}
                  stroke={counterColor}
                  strokeWidth={1.2}
                  fill="none"
                  opacity={0.14}
                />
                <Polygon
                  points={`${ringSize / 2},${ringSize * 0.16} ${ringSize * 0.84},${ringSize / 2} ${ringSize / 2},${ringSize * 0.84} ${ringSize * 0.16},${ringSize / 2}`}
                  stroke={counterColor}
                  strokeWidth={1}
                  fill="none"
                  opacity={0.14}
                />
              </Svg>
            ) : counter.backgroundTint === 'aura' ? (
              <View
                pointerEvents="none"
                style={[
                  styles.ambientHalo,
                  {
                    width: Math.round(ringSize * 0.96),
                    height: Math.round(ringSize * 0.96),
                    borderRadius: Math.round(ringSize * 0.96) / 2,
                    top: (ringSize - Math.round(ringSize * 0.96)) / 2,
                    left: (ringSize - Math.round(ringSize * 0.96)) / 2,
                    backgroundColor: `${counterColor}14`,
                    borderColor: `${counterColor}30`,
                  },
                ]}
              />
            ) : null}

            {/* Concentric Ambient Halo (strictly locked to visualContainer center) */}
            <View
              pointerEvents="none"
              style={[
                styles.ambientHalo,
                {
                  width: Math.round(ringSize * 0.74),
                  height: Math.round(ringSize * 0.74),
                  borderRadius: Math.round(ringSize * 0.74) / 2,
                  top: (ringSize - Math.round(ringSize * 0.74)) / 2,
                  left: (ringSize - Math.round(ringSize * 0.74)) / 2,
                  backgroundColor: `${counterColor}0C`,
                  borderColor: `${counterColor}20`,
                },
              ]}
            />

            {/* Mala Completion Aura */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraRing,
                {
                  width: ringSize,
                  height: ringSize,
                  borderRadius: ringSize / 2,
                  top: 0,
                  left: 0,
                  borderColor: counterColor,
                },
                auraAnimStyle,
              ]}
            />

            {/* Tap Ripple */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.rippleCircle,
                {
                  width: Math.round(ringSize * 0.76),
                  height: Math.round(ringSize * 0.76),
                  borderRadius: Math.round(ringSize * 0.76) / 2,
                  top: (ringSize - Math.round(ringSize * 0.76)) / 2,
                  left: (ringSize - Math.round(ringSize * 0.76)) / 2,
                  backgroundColor: counterColor,
                },
                rippleAnimStyle,
              ]}
            />

            <Animated.View style={tapAnimStyle}>
              {settings.visualMode === 'mala' ? (
                <MalaBeadsVisual
                  size={ringSize}
                  currentBead={progress.currentBead}
                  beadsPerMala={progress.beadsPerMala}
                  color={counterColor}
                  inactiveColor={palette.beadInactive}
                  trackColor={palette.ringTrack}
                  beadStyle={settings.beadStyle}>
                  <View style={styles.beadCenter}>
                    <Text
                      style={[
                        styles.beadCountHero,
                        {
                          color: palette.text,
                          fontSize: heroFontSize,
                          lineHeight: heroLineHeight,
                        },
                      ]}>
                      {progress.currentBead}
                    </Text>
                    <View style={[styles.beadTargetPill, { backgroundColor: palette.surfaceMuted }]}>
                      <Text
                        style={[
                          styles.beadTarget,
                          { color: palette.textSecondary, fontSize: targetFontSize },
                        ]}>
                        / {progress.beadsPerMala}
                      </Text>
                    </View>
                    {etaSeconds > 0 ? (
                      <Text style={[styles.etaText, { color: palette.textMuted }]}>
                        ETA {formatDuration(etaSeconds)}
                      </Text>
                    ) : null}
                    {counter.sittingTargetMalas ? (
                      <View
                        style={[
                          styles.stepPill,
                          { backgroundColor: `${counterColor}1A` },
                        ]}>
                        <Text style={[styles.stepPillText, { color: counterColor }]}>
                          Set {sessionMalas}/{counter.sittingTargetMalas}
                        </Text>
                      </View>
                    ) : null}
                    {counter.stepSize > 1 ? (
                      <View
                        style={[
                          styles.stepPill,
                          { backgroundColor: `${counterColor}20` },
                        ]}>
                        <Text style={[styles.stepPillText, { color: counterColor }]}>
                          +{counter.stepSize}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </MalaBeadsVisual>
              ) : (
                <ProgressRing
                  size={ringSize}
                  strokeWidth={14}
                  progress={progress.progressFraction}
                  color={counterColor}
                  trackColor={palette.ringTrack}>
                  <View style={styles.beadCenter}>
                    <Text
                      style={[
                        styles.beadCountHero,
                        {
                          color: palette.text,
                          fontSize: heroFontSize,
                          lineHeight: heroLineHeight,
                        },
                      ]}>
                      {progress.currentBead}
                    </Text>
                    <View style={[styles.beadTargetPill, { backgroundColor: palette.surfaceMuted }]}>
                      <Text
                        style={[
                          styles.beadTarget,
                          { color: palette.textSecondary, fontSize: targetFontSize },
                        ]}>
                        / {progress.beadsPerMala}
                      </Text>
                    </View>
                    {etaSeconds > 0 ? (
                      <Text style={[styles.etaText, { color: palette.textMuted }]}>
                        ETA {formatDuration(etaSeconds)}
                      </Text>
                    ) : null}
                    {counter.sittingTargetMalas ? (
                      <View
                        style={[
                          styles.stepPill,
                          { backgroundColor: `${counterColor}1A` },
                        ]}>
                        <Text style={[styles.stepPillText, { color: counterColor }]}>
                          Set {sessionMalas}/{counter.sittingTargetMalas}
                        </Text>
                      </View>
                    ) : null}
                    {counter.stepSize > 1 ? (
                      <View
                        style={[
                          styles.stepPill,
                          { backgroundColor: `${counterColor}20` },
                        ]}>
                        <Text style={[styles.stepPillText, { color: counterColor }]}>
                          +{counter.stepSize}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </ProgressRing>
              )}
            </Animated.View>
          </View>

          <Text style={[styles.tapHint, { color: palette.textMuted }]}>
            {sessionPaused
              ? 'Session paused — tap play above to resume'
              : settings.swipeToCount
                ? 'Swipe up or right to count'
                : t('tap_to_count')}
          </Text>
          </Pressable>

          {/* Non-nested top HUD bar inside tap pad: live session telemetry + Pause/Timer/Drone/Focus */}
          <View pointerEvents="box-none" style={styles.tapPadTopOverlay}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={sessionPaused ? 'Resume session' : 'Pause session'}
              onPress={() => setSessionPaused((p) => !p)}
              style={[
                styles.sessionPill,
                {
                  backgroundColor: sessionPaused ? `${counterColor}1E` : palette.surfaceMuted,
                  borderColor: sessionPaused ? `${counterColor}55` : palette.border,
                },
              ]}>
              <SessionTimerCell
                key={timerResetKey}
                active={!lockMode && !isPausedAtMala}
                paused={sessionPaused}
                sessionCount={sessionCount}
                seconds={sessionSeconds}
                cpm={sessionCpm}
                accentColor={counterColor}
                textColor={palette.text}
                mutedColor={palette.textMuted}
                cpmUnit={t('cpm_unit')}
                sessionLabel={t('session_label')}
              />
            </Pressable>
            <View style={styles.tapPadTopActions}>
              {sessionCount > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Finish and save session"
                  hitSlop={8}
                  onPress={() => setSessionFinishOpen(true)}
                  style={[
                    styles.pacingBadge,
                    { backgroundColor: `${palette.success}1C`, borderColor: `${palette.success}55` },
                  ]}>
                  <Ionicons name="checkmark-done-outline" size={13} color={palette.success} />
                  <Text style={[styles.pacingBadgeText, { color: palette.success }]}>
                    Finish
                  </Text>
                </Pressable>
              ) : null}
              {countdownSecLeft !== null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Session countdown timer"
                  hitSlop={6}
                  onPress={() => {
                    setCountdownTargetMin(null);
                    setCountdownSecLeft(null);
                  }}
                  style={[
                    styles.pacingBadge,
                    { backgroundColor: `${counterColor}1E`, borderColor: `${counterColor}55` },
                  ]}>
                  <Ionicons name="timer-outline" size={12} color={counterColor} />
                  <Text style={[styles.pacingBadgeText, { color: counterColor }]}>
                    {String(Math.floor(countdownSecLeft / 60)).padStart(2, '0')}:
                    {String(countdownSecLeft % 60).padStart(2, '0')}
                  </Text>
                </Pressable>
              ) : null}
              {counter.pacingIntervalSec ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.pacingBadge,
                    { backgroundColor: `${counterColor}18`, borderColor: `${counterColor}44` },
                  ]}>
                  <Ionicons name="pulse" size={12} color={counterColor} />
                  <Text style={[styles.pacingBadgeText, { color: counterColor }]}>
                    {counter.pacingIntervalSec}s
                  </Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  settings.droneSound === 'none'
                    ? 'Enable ambient drone'
                    : `Drone: ${settings.droneSound}`
                }
                hitSlop={8}
                onPress={() => {
                  const nextDrone =
                    settings.droneSound === 'none'
                      ? 'tanpura'
                      : settings.droneSound === 'tanpura'
                        ? 'om'
                        : 'none';
                  void updateSettings({ droneSound: nextDrone });
                }}
                style={[
                  styles.focusMiniBtn,
                  {
                    backgroundColor:
                      settings.droneSound !== 'none' ? `${counterColor}22` : palette.surfaceMuted,
                    borderColor:
                      settings.droneSound !== 'none' ? `${counterColor}55` : palette.border,
                  },
                ]}>
                <Ionicons
                  name={settings.droneSound !== 'none' ? 'musical-notes' : 'musical-notes-outline'}
                  size={15}
                  color={settings.droneSound !== 'none' ? counterColor : palette.textSecondary}
                />
              </Pressable>
              {!fullScreen ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Focus mode"
                  hitSlop={8}
                  onPress={() => setFullScreen(true)}
                  style={[
                    styles.focusMiniBtn,
                    { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                  ]}>
                  <Ionicons name="expand-outline" size={16} color={palette.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Pause / Stop at Target Overlay */}
          {isPausedAtMala ? (
            <View
              style={[
                styles.pauseOverlay,
                { backgroundColor: `${palette.surfaceElevated}F2`, borderColor: counterColor },
              ]}>
              <Ionicons name="checkmark-circle" size={38} color={counterColor} />
              <Text style={[styles.pauseTitle, { color: palette.text }]}>
                {t('paused_mala_title')}
              </Text>
              <Text style={[styles.pauseDesc, { color: palette.textSecondary }]}>
                {t('paused_mala_desc')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('continue_next_mala')}
                onPress={() => resumeFromMalaPause(counter.id)}
                style={[styles.resumeBtn, { backgroundColor: counterColor }]}>
                <Text style={styles.resumeBtnText}>{t('continue_next_mala')}</Text>
              </Pressable>
            </View>
          ) : null}
          </View>
        </GestureDetector>

        {/* Futuristic Floating Action Dock */}
        {!fullScreen ? (
          <View
            style={[
              styles.dockBar,
              settings.leftHandedMode && styles.dockBarMirrored,
              {
                backgroundColor: palette.isDark
                  ? 'rgba(22, 22, 26, 0.94)'
                  : palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('undo')}
              disabled={!canUndo}
              onPress={() => undoLastTap(counter.id)}
              style={({ pressed }) => [
                styles.dockAction,
                { opacity: !canUndo ? 0.38 : pressed ? 0.7 : 1 },
              ]}>
              <Ionicons name="arrow-undo-outline" size={19} color={palette.text} />
              <Text style={[styles.dockLabel, { color: palette.textSecondary }]} numberOfLines={1}>
                {t('undo')}
              </Text>
            </Pressable>

            <View style={[styles.dockDivider, { backgroundColor: palette.border }]} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Redo"
              disabled={!canRedo}
              onPress={() => redoLastTap(counter.id)}
              style={({ pressed }) => [
                styles.dockAction,
                { opacity: !canRedo ? 0.38 : pressed ? 0.7 : 1 },
              ]}>
              <Ionicons name="arrow-redo-outline" size={19} color={palette.text} />
              <Text style={[styles.dockLabel, { color: palette.textSecondary }]} numberOfLines={1}>
                Redo
              </Text>
            </Pressable>

            <View style={[styles.dockDivider, { backgroundColor: palette.border }]} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decrement 1"
              onPress={() => adjustCounterCount(counter.id, -1)}
              style={({ pressed }) => [
                styles.dockAction,
                { opacity: pressed ? 0.7 : 1 },
              ]}>
              <Ionicons name="remove-circle-outline" size={19} color={palette.text} />
              <Text style={[styles.dockLabel, { color: palette.textSecondary }]} numberOfLines={1}>
                -1
              </Text>
            </Pressable>

            <View style={[styles.dockDivider, { backgroundColor: palette.border }]} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('step_size_title')}
              onPress={() => {
                setCustomStepInput(String(counter.stepSize));
                setStepModalOpen(true);
              }}
              style={({ pressed }) => [
                styles.dockAction,
                { opacity: pressed ? 0.7 : 1 },
              ]}>
              <Ionicons name="flash-outline" size={19} color={counterColor} />
              <Text style={[styles.dockLabel, { color: counterColor }]} numberOfLines={1}>
                +{counter.stepSize}
              </Text>
            </Pressable>

            <View style={[styles.dockDivider, { backgroundColor: palette.border }]} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('reset_mala')}
              onPress={() => {
                if (counter.locked) {
                  Alert.alert(counter.name, 'Counter is locked. Unlock it before resetting.');
                  return;
                }
                setConfirmResetMalaOpen(true);
              }}
              style={({ pressed }) => [
                styles.dockAction,
                { opacity: pressed ? 0.7 : 1 },
              ]}>
              <Ionicons name="refresh-outline" size={19} color={palette.textSecondary} />
              <Text style={[styles.dockLabel, { color: palette.textSecondary }]} numberOfLines={1}>
                {t('reset')}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      </View>

      {/* Pocket / Table Lock Overlay */}
      {lockMode ? (
        <View style={styles.lockOverlay}>
          <Ionicons name="lock-closed" size={44} color="#FFFFFF" />
          <Text style={styles.lockTitle}>{t('lock_mode_active')}</Text>
          <Text style={styles.lockBeadPreview}>
            {progress.currentBead} / {progress.beadsPerMala} • {progress.malasCompleted}{' '}
            {t('malas_label')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('lock_mode_hint')}
            onPressIn={startUnlockHold}
            onPressOut={cancelUnlockHold}
            style={styles.unlockBtn}>
            <View style={[styles.unlockFill, { width: `${unlockProgress * 100}%`, backgroundColor: counterColor }]} />
            <Text style={styles.unlockBtnText}>
              {unlockProgress > 0 ? t('unlocking') : t('lock_mode_hint')}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Display & Quick Options Sheet */}
      <Modal
        visible={displaySheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDisplaySheetOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable
            accessibilityLabel={t('close')}
            style={styles.sheetDismissArea}
            onPress={() => setDisplaySheetOpen(false)}
          />
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
                maxHeight: Math.round(height * 0.84),
                paddingBottom: Math.max(20, insets.bottom + 8),
              },
            ]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
                {counter.name}
              </Text>
              <Pressable hitSlop={8} onPress={() => setDisplaySheetOpen(false)}>
                <Ionicons name="close" size={24} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetScrollContent}>
              {/* Keep Screen Awake */}
              <View style={styles.sheetRow}>
                <Text style={[styles.sheetLabel, { color: palette.text }]}>
                  {t('keep_awake')}
                </Text>
                <Switch
                  value={settings.keepScreenAwake}
                  onValueChange={(v) => void updateSettings({ keepScreenAwake: v })}
                  trackColor={{ true: counterColor }}
                />
              </View>

              {/* Ring vs 108 Mala toggle */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Visual Style</Text>
              <View style={styles.segmented}>
                {(['mala', 'ring'] as const).map((mode) => {
                  const active = settings.visualMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => void updateSettings({ visualMode: mode })}
                      style={[
                        styles.segBtn,
                        {
                          backgroundColor: active ? counterColor : palette.surfaceMuted,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {mode === 'mala' ? t('visual_mala') : t('visual_ring')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Bead Material */}
            {settings.visualMode === 'mala' ? (
              <View style={styles.sheetRow}>
                <Text style={[styles.sheetLabel, { color: palette.text }]}>
                  {t('bead_style_label')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.segmented}>
                  {(['classic', 'rudraksha', 'tulsi', 'sphatik', 'lotus'] as const).map((bs) => {
                    const active = settings.beadStyle === bs;
                    return (
                      <Pressable
                        key={bs}
                        onPress={() => void updateSettings({ beadStyle: bs })}
                        style={[
                          styles.segBtn,
                          { backgroundColor: active ? counterColor : palette.surfaceMuted },
                        ]}>
                        <Text
                          style={[
                            styles.segText,
                            { color: active ? '#FFFFFF' : palette.textSecondary },
                          ]}>
                          {t(`bead_${bs}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* Font size */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                {t('font_size')} ({settings.mantraFontSize})
              </Text>
              <View style={styles.segmented}>
                <Pressable
                  onPress={() =>
                    void updateSettings({
                      mantraFontSize: Math.max(18, settings.mantraFontSize - 2),
                    })
                  }
                  style={[styles.segBtn, { backgroundColor: palette.surfaceMuted }]}>
                  <Text style={[styles.segText, { color: palette.text }]}>A-</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    void updateSettings({
                      mantraFontSize: Math.min(42, settings.mantraFontSize + 2),
                    })
                  }
                  style={[styles.segBtn, { backgroundColor: palette.surfaceMuted }]}>
                  <Text style={[styles.segText, { color: palette.text }]}>A+</Text>
                </Pressable>
              </View>
            </View>

            {/* Font Style */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Font Style</Text>
              <View style={styles.segmented}>
                {(['serif', 'sans', 'mono'] as const).map((fs) => {
                  const active = (settings.fontStyle ?? 'serif') === fs;
                  return (
                    <Pressable
                      key={fs}
                      onPress={() => void updateSettings({ fontStyle: fs })}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary, textTransform: 'capitalize' },
                        ]}>
                        {fs}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Night Dim Brightness */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Night Dimmer</Text>
              <View style={styles.segmented}>
                {[0, 0.35, 0.6].map((dim) => {
                  const active = Math.abs((settings.nightDimLevel ?? 0) - dim) < 0.05;
                  return (
                    <Pressable
                      key={dim}
                      onPress={() => void updateSettings({ nightDimLevel: dim })}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {dim === 0 ? 'Off' : `${Math.round(dim * 100)}%`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tap Debounce Protection */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Tap Debounce</Text>
              <View style={styles.segmented}>
                {[0, 60, 140, 220].map((ms) => {
                  const active = (settings.tapDebounceMs ?? 60) === ms;
                  return (
                    <Pressable
                      key={ms}
                      onPress={() => void updateSettings({ tapDebounceMs: ms })}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {ms === 0 ? 'Off' : `${ms}ms`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Quarter/Half Chimes (27/54)</Text>
              <Switch
                value={Boolean(settings.quarterChimeEnabled)}
                onValueChange={(v) => void updateSettings({ quarterChimeEnabled: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Swipe Gesture to Count</Text>
              <Switch
                value={Boolean(settings.swipeToCount)}
                onValueChange={(v) => void updateSettings({ swipeToCount: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Hold-to-Repeat</Text>
              <Switch
                value={Boolean(settings.holdToRepeat)}
                onValueChange={(v) => void updateSettings({ holdToRepeat: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                {t('show_transliteration')}
              </Text>
              <Switch
                value={settings.showTransliteration}
                onValueChange={(v) => void updateSettings({ showTransliteration: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                {t('show_meaning')}
              </Text>
              <Switch
                value={settings.showMeaning}
                onValueChange={(v) => void updateSettings({ showMeaning: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>{t('one_handed')}</Text>
              <Switch
                value={settings.leftHandedMode}
                onValueChange={(v) => void updateSettings({ leftHandedMode: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            {/* Interval Mindfulness Bell */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                Interval Bell
              </Text>
              <View style={styles.segmented}>
                {([null, 1, 3, 5] as (number | null)[]).map((mins) => {
                  const active = intervalBellMin === mins;
                  return (
                    <Pressable
                      key={`ib-${String(mins ?? 'off')}`}
                      onPress={() => setIntervalBellMin(mins)}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {mins === null ? 'Off' : `${mins}m`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Timed Japa Countdown */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                Session Timer
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.segmented}>
                {([null, 5, 10, 15, 21] as (number | null)[]).map((mins) => {
                  const active =
                    mins === null
                      ? countdownSecLeft === null
                      : countdownTargetMin === mins && countdownSecLeft !== null;
                  return (
                    <Pressable
                      key={String(mins ?? 'off')}
                      onPress={() => {
                        setCountdownTargetMin(mins);
                        setCountdownSecLeft(mins ? mins * 60 : null);
                        setTimerDoneBanner(false);
                      }}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {mins === null ? t('drone_none') : `${mins}m`}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Background Drone */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                {t('drone_label')}
              </Text>
              <View style={styles.segmented}>
                {(['none', 'tanpura', 'om'] as const).map((d) => {
                  const active = settings.droneSound === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => void updateSettings({ droneSound: d })}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {t(`drone_${d}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {settings.droneSound !== 'none' ? (
              <View style={styles.sheetRow}>
                <Text style={[styles.sheetLabel, { color: palette.text }]}>
                  {t('drone_volume')} ({Math.round(settings.droneVolume * 100)}%)
                </Text>
                <View style={styles.segmented}>
                  <Pressable
                    onPress={() => {
                      const next = Math.max(0.1, Number((settings.droneVolume - 0.15).toFixed(2)));
                      updateDroneVolume(next);
                      void updateSettings({ droneVolume: next });
                    }}
                    style={[styles.segBtn, { backgroundColor: palette.surfaceMuted }]}>
                    <Text style={[styles.segText, { color: palette.text }]}>-</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const next = Math.min(1, Number((settings.droneVolume + 0.15).toFixed(2)));
                      updateDroneVolume(next);
                      void updateSettings({ droneVolume: next });
                    }}
                    style={[styles.segBtn, { backgroundColor: palette.surfaceMuted }]}>
                    <Text style={[styles.segText, { color: palette.text }]}>+</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Tap Button Style / Size */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                Tap Visual Shape
              </Text>
              <View style={styles.segmented}>
                {(
                  [
                    { id: 'ring', lbl: 'Ring' },
                    { id: 'orb', lbl: 'Orb' },
                    { id: 'compact', lbl: 'Compact' },
                  ] as const
                ).map((sh) => {
                  const active = (settings.tapButtonShape ?? 'ring') === sh.id;
                  return (
                    <Pressable
                      key={sh.id}
                      onPress={() => void updateSettings({ tapButtonShape: sh.id })}
                      style={[
                        styles.segBtn,
                        { backgroundColor: active ? counterColor : palette.surfaceMuted },
                      ]}>
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {sh.lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                Quiet Focus (Mute Chimes)
              </Text>
              <Switch
                value={Boolean(settings.quietRespectDnd)}
                onValueChange={(v) => void updateSettings({ quietRespectDnd: v })}
                trackColor={{ true: counterColor }}
              />
            </View>

            {/* Tap Area Height */}
            <View style={styles.sheetRow}>
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                {t('tap_area_height')} ({Math.round(activeTapRatio * 100)}%)
              </Text>
              <View style={styles.segmented}>
                <Pressable
                  onPress={() =>
                    void updateSettings({
                      tapAreaRatio: Math.max(0.48, Number((activeTapRatio - 0.04).toFixed(2))),
                    })
                  }
                  style={[styles.segBtn, { backgroundColor: palette.surfaceMuted }]}>
                  <Text style={[styles.segText, { color: palette.text }]}>-</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    void updateSettings({
                      tapAreaRatio: Math.min(0.8, Number((activeTapRatio + 0.04).toFixed(2))),
                    })
                  }
                  style={[styles.segBtn, { backgroundColor: palette.surfaceMuted }]}>
                  <Text style={[styles.segText, { color: palette.text }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={() => {
                setDisplaySheetOpen(false);
                void shareSnapshotCard(
                  progressSnapshotRef,
                  `${counter.name} — Japa Progress`,
                  `${counter.name}\n${counter.mantraText}\nProgress: ${progress.malasCompleted} malas (${counter.totalCount} chants)`
                );
              }}
              style={[styles.sheetEditBtn, { backgroundColor: `${counterColor}16` }]}>
              <Ionicons name="image-outline" size={18} color={counterColor} />
              <Text style={[styles.sheetActionText, { color: counterColor }]}>
                Share Progress Image Card
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setDisplaySheetOpen(false);
                void Share.share({
                  message: `${counter.name}\n${counter.mantraText}\nProgress: ${progress.malasCompleted} malas (${counter.totalCount} chants)`,
                  title: counter.name,
                }).catch(() => {});
              }}
              style={[styles.sheetEditBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons name="share-social-outline" size={18} color={palette.text} />
              <Text style={[styles.sheetActionText, { color: palette.text }]}>
                Share Progress & Mantra
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setDisplaySheetOpen(false);
                router.push(`/counter/form?id=${counter.id}`);
              }}
              style={[styles.sheetEditBtn, { backgroundColor: `${counterColor}18` }]}>
              <Ionicons name="create-outline" size={18} color={counterColor} />
              <Text style={[styles.sheetActionText, { color: counterColor }]}>
                {t('edit_practice')}
              </Text>
            </Pressable>

            <View style={styles.sheetDivider} />

            <View style={styles.sheetDangerRow}>
              <Pressable
                onPress={() => {
                  setDisplaySheetOpen(false);
                  if (counter.locked) {
                    Alert.alert(counter.name, 'Counter is locked. Unlock it before resetting.');
                    return;
                  }
                  setConfirmResetMalaOpen(true);
                }}
                style={[styles.sheetActionBtn, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.sheetActionText, { color: palette.text }]}>
                  {t('reset_mala')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setDisplaySheetOpen(false);
                  if (counter.locked) {
                    Alert.alert(counter.name, 'Counter is locked. Unlock it before resetting.');
                    return;
                  }
                  setConfirmResetAllOpen(true);
                }}
                style={[styles.sheetActionBtn, { backgroundColor: `${palette.danger}1F` }]}>
                <Text style={[styles.sheetActionText, { color: palette.danger }]}>
                  {t('reset_all')}
                </Text>
              </Pressable>
            </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Manual Count Edit Modal */}
      <Modal
        visible={manualModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setManualModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
            ]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              {t('manual_edit_title')}
            </Text>
            <Text style={[styles.modalDesc, { color: palette.textSecondary }]}>
              {t('manual_edit_desc')}
            </Text>
            <TextInput
              value={manualValue}
              onChangeText={setManualValue}
              keyboardType="number-pad"
              autoFocus
              style={[
                styles.modalInput,
                {
                  color: palette.text,
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                },
              ]}
            />
            <View style={styles.presetWrap}>
              <Pressable
                onPress={() => {
                  const cur = Math.max(0, parseInt(manualValue, 10) || 0);
                  setManualValue(String(Math.max(0, cur - progress.beadsPerMala)));
                }}
                style={[styles.presetChip, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.presetChipText, { color: palette.text }]}>-1 Mala</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const cur = Math.max(0, parseInt(manualValue, 10) || 0);
                  setManualValue(String(cur + progress.beadsPerMala));
                }}
                style={[styles.presetChip, { backgroundColor: `${counterColor}1E` }]}>
                <Text style={[styles.presetChipText, { color: counterColor }]}>+1 Mala</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const cur = Math.max(0, parseInt(manualValue, 10) || 0);
                  setManualValue(String(cur + progress.beadsPerMala * 5));
                }}
                style={[styles.presetChip, { backgroundColor: `${counterColor}1E` }]}>
                <Text style={[styles.presetChipText, { color: counterColor }]}>+5 Malas</Text>
              </Pressable>
            </View>
            <View style={styles.jumpRow}>
              <Text style={[styles.modalDesc, { color: palette.textSecondary, flex: 1 }]}>
                Jump to bead (0–{progress.beadsPerMala - 1}):
              </Text>
              <TextInput
                value={jumpBeadValue}
                onChangeText={setJumpBeadValue}
                keyboardType="number-pad"
                style={[
                  styles.modalInput,
                  {
                    width: 82,
                    paddingVertical: 8,
                    textAlign: 'center',
                    color: palette.text,
                    borderColor: palette.border,
                    backgroundColor: palette.surface,
                  },
                ]}
              />
              <Pressable
                onPress={() => {
                  const b = Math.max(
                    0,
                    Math.min(progress.beadsPerMala - 1, parseInt(jumpBeadValue, 10) || 0)
                  );
                  const baseMalasTotal = progress.malasCompleted * progress.beadsPerMala;
                  setManualValue(String(baseMalasTotal + b));
                }}
                style={[styles.presetChip, { backgroundColor: `${counterColor}20` }]}>
                <Text style={[styles.presetChipText, { color: counterColor }]}>Set</Text>
              </Pressable>
            </View>
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => setManualModalOpen(false)}
                style={[styles.modalBtn, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.modalBtnText, { color: palette.text }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const parsed = parseInt(manualValue, 10);
                  if (!Number.isNaN(parsed) && parsed >= 0) {
                    setCounterTotalCount(counter.id, parsed);
                  }
                  setManualModalOpen(false);
                }}
                style={[styles.modalBtn, { backgroundColor: counterColor }]}>
                <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>{t('save')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Step Size Modal */}
      <Modal
        visible={stepModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStepModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
            ]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              {t('setting_step_size')}
            </Text>
            <View style={styles.presetWrap}>
              {STEP_PRESETS.map((step) => {
                const active = counter.stepSize === step;
                return (
                  <Pressable
                    key={step}
                    onPress={() => {
                      void updateCounter(counter.id, { stepSize: step });
                      setStepModalOpen(false);
                    }}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: active ? counterColor : palette.surfaceMuted,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.presetChipText,
                        { color: active ? '#FFFFFF' : palette.text },
                      ]}>
                      +{step}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={customStepInput}
              onChangeText={setCustomStepInput}
              keyboardType="number-pad"
              placeholder="Custom step"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.modalInput,
                {
                  color: palette.text,
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                },
              ]}
            />
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => setStepModalOpen(false)}
                style={[styles.modalBtn, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.modalBtnText, { color: palette.text }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const parsed = parseInt(customStepInput, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1) {
                    void updateCounter(counter.id, { stepSize: parsed });
                  }
                  setStepModalOpen(false);
                }}
                style={[styles.modalBtn, { backgroundColor: counterColor }]}>
                <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>{t('save')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Milestone Celebration Modal */}
      <Modal
        visible={milestoneReached !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMilestoneReached(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.milestoneCard,
              { backgroundColor: palette.surfaceElevated, borderColor: counterColor },
            ]}>
            <View style={[styles.milestoneBadge, { backgroundColor: `${counterColor}20` }]}>
              <Ionicons name="sparkles" size={34} color={counterColor} />
            </View>
            <Text style={[styles.milestoneTitle, { color: palette.text }]}>
              {t('milestone_title')}
            </Text>
            <Text style={[styles.milestoneBody, { color: palette.textSecondary }]}>
              {t('milestone_body', {
                count: milestoneReached ?? 1,
                name: counter.name,
              })}
            </Text>
            <Pressable
              onPress={() => setMilestoneReached(null)}
              style={[styles.milestoneBtn, { backgroundColor: counterColor }]}>
              <Text style={styles.milestoneBtnText}>{t('done')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Session Journal / Finish Modal */}
      <Modal
        visible={sessionFinishOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSessionFinishOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
            ]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              Finish & Save Session
            </Text>
            <Text style={[styles.modalDesc, { color: palette.textSecondary }]}>
              {sessionCount} chants ({sessionMalas} malas) in {formatDuration(sessionSeconds)}
            </Text>

            <Text style={[styles.sessionMoodLabel, { color: palette.textSecondary }]}>
              How did this sitting feel?
            </Text>
            <View style={styles.presetWrap}>
              {(
                [
                  { id: 'peaceful', label: 'Peaceful' },
                  { id: 'focused', label: 'Focused' },
                  { id: 'devotional', label: 'Devotional' },
                  { id: 'grateful', label: 'Grateful' },
                  { id: 'restless', label: 'Restless' },
                ] as { id: SessionMood; label: string }[]
              ).map((m) => {
                const selected = sessionMood === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setSessionMood(m.id)}
                    style={[
                      styles.presetChip,
                      { backgroundColor: selected ? counterColor : palette.surfaceMuted },
                    ]}>
                    <Text
                      style={[
                        styles.presetChipText,
                        { color: selected ? '#FFFFFF' : palette.text, fontSize: 13 },
                      ]}>
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={sessionNote}
              onChangeText={setSessionNote}
              placeholder="Optional reflection or insight..."
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.modalInput,
                {
                  color: palette.text,
                  borderColor: palette.border,
                  backgroundColor: palette.surface,
                  minHeight: 72,
                  textAlignVertical: 'top',
                  fontSize: 14,
                  fontWeight: '400',
                },
              ]}
            />

            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => setSessionFinishOpen(false)}
                style={[styles.modalBtn, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.modalBtnText, { color: palette.textSecondary }]}>
                  {t('cancel')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void (async () => {
                    await finishSessionLog({
                      counterId: counter.id,
                      startedAt: sessionStartedAt,
                      durationSec: sessionSeconds,
                      count: sessionCount,
                      mood: sessionMood,
                      note: sessionNote,
                    });
                    setSessionFinishOpen(false);
                    setSessionCount(0);
                    setSessionSeconds(0);
                    setSessionStartedAt(new Date().toISOString());
                    setSessionNote('');
                    setTimerResetKey((k) => k + 1);
                  })();
                }}
                style={[styles.modalBtn, { backgroundColor: counterColor }]}>
                <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>
                  Save Session
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={confirmResetMalaOpen}
        title={t('reset_mala_title')}
        body={t('reset_mala_body')}
        confirmLabel={t('reset')}
        cancelLabel={t('cancel')}
        destructive
        onCancel={() => setConfirmResetMalaOpen(false)}
        onConfirm={() => {
          resetCurrentMala(counter.id);
          setConfirmResetMalaOpen(false);
        }}
      />

      <ConfirmModal
        visible={confirmResetAllOpen}
        title={t('reset_all_title')}
        body={t('reset_all_body', { name: counter.name })}
        confirmLabel={t('reset')}
        cancelLabel={t('cancel')}
        destructive
        onCancel={() => setConfirmResetAllOpen(false)}
        onConfirm={() => {
          void (async () => {
            if (Platform.OS !== 'web' && settings.biometricLockEnabled) {
              const ok = await promptBiometricUnlock(t('biometric_reset_prompt'));
              if (!ok) {
                setConfirmResetAllOpen(false);
                return;
              }
            }
            resetCounterTotal(counter.id);
            setSessionCount(0);
            setTimerResetKey((k) => k + 1);
            setConfirmResetAllOpen(false);
          })();
        }}
      />

      {settings.onboardingCompleted && !settings.countingCoachmarkSeen && !fullScreen && !lockMode ? (
        <FirstUseGuideOverlay
          accentColor={counterColor}
          onDismiss={() => void updateSettings({ countingCoachmarkSeen: true })}
        />
      ) : null}

      {(settings.nightDimLevel ?? 0) > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.nightDimOverlay,
            { backgroundColor: `rgba(0, 0, 0, ${settings.nightDimLevel})` },
          ]}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  mainContentArea: {
    flex: 1,
  },
  mainContentLandscape: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  missingWrap: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  headerClockText: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  etaText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  jumpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nightDimOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
  },
  watermarkSymbol: {
    position: 'absolute',
    textAlign: 'center',
  },
  watermarkSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  counterName: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullScreenTopBar: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  exitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  exitPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  mantraSection: {
    paddingHorizontal: 18,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  heightHandleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  heightHandleBar: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
  },
  mantraScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 12,
    gap: 6,
  },
  mantraText: {
    fontFamily: Platform.select({
      ios: 'NotoSerifDevanagari_600SemiBold',
      android: 'NotoSerifDevanagari_600SemiBold',
      default: undefined,
    }),
    fontWeight: '600',
    textAlign: 'center',
  },
  mantraFallback: {
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
  },
  transliteration: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 21,
  },
  meaning: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 340,
  },
  refAudioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 4,
  },
  refAudioText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  mantraExtraPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  namavaliWrap: {
    alignItems: 'center',
    gap: 4,
  },
  namavaliIdx: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  namavaliNext: {
    fontSize: 13,
    opacity: 0.75,
  },
  notesBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    width: '100%',
    maxWidth: 340,
  },
  notesText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  lowerZone: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    justifyContent: 'space-between',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statEditableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statLbl: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 26,
  },
  tapPadWrap: {
    flex: 1,
    position: 'relative',
    marginVertical: 8,
  },
  tapSurface: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 12,
    paddingTop: 42,
    paddingBottom: 12,
    borderRadius: 28,
    borderWidth: 1,
  },
  tapPadTopOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 8,
  },
  sessionPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  sessionPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  sessionPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sessionPillSep: {
    fontSize: 11,
  },
  focusMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapPadTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pacingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  pacingBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ambientHalo: {
    position: 'absolute',
    borderWidth: 1,
  },
  visualContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  auraRing: {
    position: 'absolute',
    borderWidth: 3,
  },
  rippleCircle: {
    position: 'absolute',
  },
  beadCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  beadCountHero: {
    fontSize: 54,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    lineHeight: 60,
  },
  beadTargetPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
  },
  beadTarget: {
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  stepPill: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  stepPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tapHint: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '500',
  },
  malaToast: {
    position: 'absolute',
    top: 4,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  malaToastText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pauseOverlay: {
    position: 'absolute',
    inset: 12,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  pauseTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  pauseDesc: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  resumeBtn: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 16,
  },
  resumeBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  dockBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    height: 58,
    paddingHorizontal: 6,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  dockBarMirrored: {
    flexDirection: 'row-reverse',
  },
  dockAction: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dockLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  dockDivider: {
    width: 1,
    height: 26,
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(10, 10, 12, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
    zIndex: 50,
  },
  lockTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
  },
  lockBeadPreview: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  unlockBtn: {
    marginTop: 18,
    width: '100%',
    maxWidth: 280,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  unlockFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  unlockBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetDismissArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetCard: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 12,
  },
  sheetScrollContent: {
    gap: 14,
    paddingBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    paddingRight: 10,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sheetLabel: {
    fontSize: 15,
    fontWeight: '500',
    flex: 1,
  },
  segmented: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  segText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sheetDivider: {
    height: 1,
    backgroundColor: 'rgba(128,128,128,0.18)',
  },
  sheetDangerRow: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 10,
  },
  sheetActionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetEditBtn: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalDesc: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    fontWeight: '600',
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  presetWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  presetChipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  milestoneCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 26,
    borderWidth: 1.5,
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  milestoneBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneTitle: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  milestoneBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  milestoneBtn: {
    marginTop: 8,
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 16,
  },
  milestoneBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sessionMoodLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
