import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { HapticIntensity, SoundChoice } from '@/types/japa';

const SOUND_ASSETS: Record<Exclude<SoundChoice, 'none'>, number> = {
  click: require('../assets/sounds/click.wav'),
  bowl: require('../assets/sounds/bowl.wav'),
  bell: require('../assets/sounds/bell.wav'),
};

const loadedSounds: Partial<Record<Exclude<SoundChoice, 'none'>, Audio.Sound>> = {};
let audioInitialized = false;

export async function initFeedbackAudio(): Promise<void> {
  if (audioInitialized || Platform.OS === 'web') return;
  audioInitialized = true;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: false,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
    const keys: Array<Exclude<SoundChoice, 'none'>> = ['click', 'bowl', 'bell'];
    await Promise.all(
      keys.map(async (key) => {
        try {
          const { sound } = await Audio.Sound.createAsync(SOUND_ASSETS[key], {
            shouldPlay: false,
            volume: key === 'click' ? 0.65 : 0.85,
          });
          loadedSounds[key] = sound;
        } catch {
          // Non-fatal on simulators without audio device
        }
      })
    );
  } catch {
    // Ignore audio initialization failure
  }
}

export function playSoundInstant(choice: SoundChoice): void {
  if (choice === 'none' || Platform.OS === 'web') return;
  const sound = loadedSounds[choice];
  if (!sound) {
    void initFeedbackAudio();
    return;
  }
  void sound.replayAsync().catch(() => {
    // Ignore occasional replay overlap race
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
