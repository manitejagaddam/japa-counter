import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { DroneChoice, HapticIntensity, SoundChoice } from '@/types/japa';

const SOUND_ASSETS: Record<Exclude<SoundChoice, 'none'>, number> = {
  click: require('../assets/sounds/click.wav'),
  bowl: require('../assets/sounds/bowl.wav'),
  bell: require('../assets/sounds/bell.wav'),
  ghanta: require('../assets/sounds/ghanta.wav'),
  rudraksha: require('../assets/sounds/rudraksha.wav'),
  shankha: require('../assets/sounds/shankha.wav'),
};

const DRONE_ASSETS: Record<Exclude<DroneChoice, 'none'>, number> = {
  tanpura: require('../assets/sounds/tanpura.wav'),
  om: require('../assets/sounds/om_drone.wav'),
};

const loadedPlayers: Partial<Record<Exclude<SoundChoice, 'none'>, AudioPlayer>> = {};
let audioInitialized = false;

let activeDronePlayer: AudioPlayer | null = null;
let activeDroneChoice: DroneChoice = 'none';

let activeRefPlayer: AudioPlayer | null = null;
let activeRefUri: string | null = null;

export async function initFeedbackAudio(): Promise<void> {
  if (audioInitialized) return;
  audioInitialized = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
    const keys = Object.keys(SOUND_ASSETS) as Exclude<SoundChoice, 'none'>[];
    for (const key of keys) {
      try {
        const player = createAudioPlayer(SOUND_ASSETS[key]);
        if (Platform.OS !== 'web') {
          player.volume = key === 'click' || key === 'rudraksha' ? 0.65 : 0.85;
        }
        loadedPlayers[key] = player;
      } catch {
        // Non-fatal on environments without audio output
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

export function startDroneLoop(choice: DroneChoice, volume: number): void {
  if (choice === 'none') {
    stopDroneLoop();
    return;
  }
  if (activeDronePlayer && activeDroneChoice === choice) {
    if (Platform.OS !== 'web') {
      activeDronePlayer.volume = Math.max(0.05, Math.min(1, volume));
    }
    if (!activeDronePlayer.playing) {
      activeDronePlayer.play();
    }
    return;
  }
  stopDroneLoop();
  try {
    const player = createAudioPlayer(DRONE_ASSETS[choice]);
    player.loop = true;
    if (Platform.OS !== 'web') {
      player.volume = Math.max(0.05, Math.min(1, volume));
    }
    player.play();
    activeDronePlayer = player;
    activeDroneChoice = choice;
  } catch {
    activeDronePlayer = null;
    activeDroneChoice = 'none';
  }
}

export function updateDroneVolume(volume: number): void {
  if (activeDronePlayer && Platform.OS !== 'web') {
    activeDronePlayer.volume = Math.max(0.05, Math.min(1, volume));
  }
}

export function stopDroneLoop(): void {
  if (activeDronePlayer) {
    try {
      activeDronePlayer.pause();
      activeDronePlayer.remove();
    } catch {
      // Safe cleanup
    }
    activeDronePlayer = null;
    activeDroneChoice = 'none';
  }
}

export function toggleReferenceAudio(uri: string): boolean {
  if (activeRefPlayer && activeRefUri === uri) {
    if (activeRefPlayer.playing) {
      activeRefPlayer.pause();
      return false;
    }
    void activeRefPlayer
      .seekTo(0)
      .then(() => activeRefPlayer?.play())
      .catch(() => activeRefPlayer?.play());
    return true;
  }
  stopReferenceAudio();
  try {
    const player = createAudioPlayer(uri);
    player.play();
    activeRefPlayer = player;
    activeRefUri = uri;
    return true;
  } catch {
    return false;
  }
}

export function stopReferenceAudio(): void {
  if (activeRefPlayer) {
    try {
      activeRefPlayer.pause();
      activeRefPlayer.remove();
    } catch {
      // Safe cleanup
    }
    activeRefPlayer = null;
    activeRefUri = null;
  }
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
