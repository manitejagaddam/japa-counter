import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { HapticIntensity, SoundChoice } from '@/types/japa';

const SOUND_ASSETS: Record<Exclude<SoundChoice, 'none'>, number> = {
  click: require('../assets/sounds/click.wav'),
  bowl: require('../assets/sounds/bowl.wav'),
  bell: require('../assets/sounds/bell.wav'),
};

const loadedPlayers: Partial<Record<Exclude<SoundChoice, 'none'>, AudioPlayer>> = {};
let audioInitialized = false;

export async function initFeedbackAudio(): Promise<void> {
  if (audioInitialized) return;
  audioInitialized = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
    const keys: Array<Exclude<SoundChoice, 'none'>> = ['click', 'bowl', 'bell'];
    for (const key of keys) {
      try {
        const player = createAudioPlayer(SOUND_ASSETS[key]);
        if (Platform.OS !== 'web') {
          player.volume = key === 'click' ? 0.65 : 0.85;
        }
        loadedPlayers[key] = player;
      } catch {
        // Non-fatal on simulators or environments without audio output
      }
    }
  } catch {
    // Ignore audio initialization failure
  }
}

export function playSoundInstant(choice: SoundChoice): void {
  if (choice === 'none') return;
  const player = loadedPlayers[choice];
  if (!player) {
    void initFeedbackAudio();
    return;
  }
  void player
    .seekTo(0)
    .then(() => {
      player.play();
    })
    .catch(() => {
      try {
        player.play();
      } catch {
        // Ignore rapid-tap playback race
      }
    });
}

export function triggerTapHaptic(intensity: HapticIntensity): void {
  if (Platform.OS === 'web') return;
  const style =
    intensity === 'light'
      ? Haptics.ImpactFeedbackStyle.Light
      : intensity === 'heavy'
        ? Haptics.ImpactFeedbackStyle.Heavy
        : Haptics.ImpactFeedbackStyle.Medium;
  void Haptics.impactAsync(style).catch(() => {});
}

export function triggerMalaCompleteHaptic(): void {
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  setTimeout(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  }, 150);
}

export function triggerMilestoneHaptic(): void {
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  setTimeout(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  }, 140);
  setTimeout(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, 300);
}
