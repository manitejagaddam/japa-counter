# Japa Counter (108-Bead Mala App)

A calm, offline-first React Native + Expo mobile app for counting mantra chants on a 108-bead mala (with customizable bead counts, unlimited counters, Devanagari typography, daily streaks, reminders, and local JSON backup).

## Features

- **Unlimited Counters**: Track separate mantra practices independently, each with its own count, completed malas, step size, daily goal, color, symbol, and daily reminder.
- **100% Offline & Private**: All data is stored locally on-device in SQLite (`expo-sqlite`). No accounts, no backend, no analytics.
- **Optimized Counting Screen**:
  - Prominent Devanagari/Telugu/script mantra display (`Noto Serif/Sans Devanagari` & `Noto Serif/Sans Telugu`) with adjustable font size and toggles for transliteration and meaning.
  - Switchable **108-Bead Mala** visual (with Sumero/Guru bead) or **Circular Progress Ring**.
  - Instant (`onPressIn`) lower-2/3 tap zone with Reanimated pulse, `expo-haptics`, and preloaded `expo-audio` sound playback (`bell`, `bowl`, `click`).
  - Live session stats: current bead, malas completed, total count, today's count, session count, session timer, and counts-per-minute.
  - Controls: Undo stack, `-`/`+` adjust, custom step size, reset current mala, reset all (with confirmation), manual count edit, **Pocket Lock Mode** (1.2s long-press to unlock), **Keep Screen Awake** (`expo-keep-awake`), **Distraction-Free Fullscreen**, and **Left-Handed / One-Handed** layout mirroring.
- **Mala Completion & Milestones**:
  - Distinct haptic pattern, bell/bowl chime, subtle expanding aura, optional pause on mala completion, stop-at-target boundary capping, and configurable milestone celebrations (`1, 11, 21, 51, 108`).
- **Home & Management**:
  - Daily summary strip (today's chants, today's malas, current streak), search, Active/Archived tabs, pin to top, reorder mode, swipe actions (edit, archive, delete with confirmation), and undo snackbar.
  - Built-in **Mantra & Shloka Library** (20 mantras and shlokas in Telugu, Hindi/Sanskrit Devanagari, and English) + live card preview when creating/editing.
- **Stats & History**:
  - Per-counter and overall Daily / Weekly / Monthly / Yearly bar charts, 90-day consistency heatmap, current & best streaks, daily average, best day, goal progress bar, and past days log.
- **Themes, Languages & Backup**:
  - 4 themes (`Light`, `Dark`, `AMOLED`, `Saffron`) + custom accent colors.
  - Full **English**, **Hindi (हिन्दी)**, and **Telugu (తెలుగు)** i18n support.
  - Export and restore full JSON backups via the native share sheet and document picker.

## Project Structure

```text
app/                    # Expo Router screens (_layout, onboarding, tabs, counter/[id], counter/form)
components/             # Reusable UI (CounterCard, MalaBeadsVisual, ProgressRing, StatsCharts, ConfirmModal)
store/                  # Zustand state store with debounced SQLite persistence + AppState flush
db/                     # SQLite schema, migrations, first-launch seeding, transactions
utils/                  # Pure counting logic, local-timezone date/streak helpers, audio/haptics, notifications, backup
constants/              # Themes, accent palette, icons, and Mantra Library presets
i18n/                   # English, Hindi, and Telugu translation dictionaries
hooks/                  # Theme palette and translation hooks
types/                  # Shared TypeScript interfaces
assets/sounds/          # Offline WAV files (bell.wav, bowl.wav, click.wav)
__tests__/              # Jest unit tests for counting logic and local midnight rollover
```

## How to Customize

- **App Name & Bundle ID**: Update `expo.name`, `expo.slug`, `expo.scheme`, `expo.ios.bundleIdentifier`, and `expo.android.package` in `app.json` (and `app_name` in `i18n/en.ts` / `i18n/hi.ts`).
- **Themes & Colors**: Edit `THEMES` and `ACCENT_COLORS` in `constants/themes.ts`.
- **Mantra Library**: Add or edit entries in `MANTRA_LIBRARY` inside `constants/mantras.ts`.
- **Default Seeded Counters**: Edit `createSeedCounters` in `db/defaults.ts`.
- **Languages**: Add a new dictionary file under `i18n/` (matching `TranslationKey` from `i18n/en.ts`) and register it in `i18n/index.ts` and `app/(tabs)/settings.tsx`.
- **Audio Assets**: Replace `assets/sounds/bell.wav`, `bowl.wav`, or `click.wav` with your own custom audio files.

## Commands

### Install & Verify
```bash
npm install
npm run typecheck
npm test
npm run lint
```

### Run Locally
```bash
npx expo start
# Android emulator / connected device
npm run android
# iOS simulator (macOS)
npm run ios
```

### Build APK / AAB with EAS
```bash
npm install -g eas-cli
eas login
eas build:configure

# Android APK (internal testing / sideloading)
eas build --platform android --profile preview

# Android AAB (Google Play Store)
eas build --platform android --profile production

# iOS build
eas build --platform ios --profile production
```
