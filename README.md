# Japa Counter (108-Bead Mala App)

A calm, offline-first React Native + Expo mobile app for counting mantra chants on a 108-bead mala (with customizable bead counts, unlimited counters, Devanagari typography, daily streaks, reminders, and local JSON backup).

## Features

- **Unlimited Counters**: Track separate mantra practices independently, each with its own count, completed malas, step size, daily goal, color, symbol, and daily reminder.
- **100% Offline & Private**: All data is stored locally on-device in SQLite (`expo-sqlite`). No accounts, no backend, no analytics.
- **Optimized Counting Screen**:
  - Prominent Devanagari, Telugu, Tamil, Kannada, Malayalam, and English mantra display (`Noto Serif/Sans` script fonts) with adjustable font size and toggles for transliteration, meaning, and **Notes / Phalashruti**.
  - Switchable **108-Bead Mala** visual (with **Bead Material Themes**: Classic, Rudraksha, Tulsi, Sphatik, Lotus + Sumero/Guru bead) or **Circular Progress Ring**.
  - Instant (`onPressIn`) lower-tap zone + **Android Hardware Volume, Media Key & Proximity Wave Counting** (on native EAS/APK builds, even in Pocket Lock Mode), Reanimated pulse, `expo-haptics`, preloaded `expo-audio` chimes (`bell`, `bowl`, `click`, `ghanta`, `rudraksha`, `shankha`), optional **Tanpura / Om Drone loop**, per-counter **Guided Pacing Chime**, and per-counter **Reference Audio Clip**.
  - Optional **108 Ashtottara Namavali** line-by-line chanting reader (`1/108` → `108/108`) synced to every bead tap.
  - Live session stats: current bead, malas completed, total count, today's count, session count, session timer, and counts-per-minute.
  - Controls: Undo stack, `-`/`+` adjust, custom step size, reset current mala, reset all (with confirmation), manual count edit, **Pocket Lock Mode** (1.2s long-press to unlock), **Keep Screen Awake** (`expo-keep-awake`), **Distraction-Free Fullscreen**, and **Left-Handed / One-Handed** layout mirroring.
- **Mala Completion, Sankalpa & Milestones**:
  - Distinct haptic pattern, bell/bowl/ghanta/conch chime, subtle expanding aura, optional pause on mala completion, stop-at-target boundary capping, **Sankalpa (Vow / Target Challenge)** countdown & pace tracking, and configurable milestone celebrations (`1, 11, 21, 51, 108`).
- **Home & Management**:
  - Daily summary strip (today's chants, today's malas, current streak), search, Active/Archived tabs, pin to top, reorder mode, swipe actions (edit, archive, delete with confirmation), and undo snackbar.
  - Built-in **Mantra & Shloka Library** (20 mantras and shlokas + built-in 108 Namavali sets) + live card preview when creating/editing.
- **Stats & History**:
  - Per-counter and overall Daily / Weekly / Monthly / Yearly bar charts, Sankalpa vow progress card, 90-day consistency heatmap, current & best streaks, daily average, best day, goal progress bar, and past days log.
- **Themes, Languages, Lock & Backups**:
  - 4 themes (`Light`, `Dark`, `AMOLED`, `Saffron`) + custom accent colors.
  - Full **English**, **Hindi (हिन्दी)**, **Telugu (తెలుగు)**, **Tamil (தமிழ்)**, **Kannada (ಕನ್ನಡ)**, **Malayalam (മലയാളം)**, **Bengali (বাংলা)**, **Gujarati (ગુજરાતી)**, and **Odia (ଓଡ଼ିଆ)** i18n support.
  - Optional **Biometric / PIN App Lock** (`expo-local-authentication`, including reset confirmation guards).
  - Android **Home Screen Widget** & **Quick Settings Tile** jumping straight to your primary counter.
  - Export/restore full **JSON backups**, export **CSV daily logs** or formatted **PDF Practice Reports** (`expo-print`), and automatic daily on-device JSON snapshots (latest 7 retained).

## Project Structure

```text
app/                    # Expo Router screens (_layout, onboarding, tabs, counter/[id], counter/form)
components/             # Reusable UI (BiometricLockGate, CounterCard, MalaBeadsVisual, ProgressRing, StatsCharts, ConfirmModal)
plugins/                # Expo Config Plugins (withVolumeButtonCounting.js, withAndroidSystemAddons.js)
store/                  # Zustand state store with debounced SQLite persistence + AppState flush
db/                     # SQLite schema, migrations, first-launch seeding, transactions
utils/                  # Counting logic, date/streak, audio/haptics, notifications, backup/CSV/PDF, biometrics, nativeAddons, volumeButtons
constants/              # Themes, accent palette, icons, Mantra Library & 108 Namavali presets
i18n/                   # English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Gujarati & Odia dictionaries
hooks/                  # Theme palette and translation hooks
types/                  # Shared TypeScript interfaces
assets/sounds/          # Offline WAV files (bell, bowl, click, ghanta, rudraksha, shankha, tanpura, om_drone)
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
