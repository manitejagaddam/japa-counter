# AGENTS.md — Japa Counter Engineering Log, Addons & Notes

This document records the build log, installed addons/packages, important implementation details to notice, future suggestions, and the complete required file map for **Japa Counter**.

---

## 1. Build & Verification Logs

### Chronological Execution Log
1. **Project Initialization (`create-expo-app`)**
   - Scaffolded Expo SDK `~58.1.0` (`default@sdk-58` template) with React `19.3.0`, React Native `0.88.1`, TypeScript `~6.0.3`, and Expo Router `~58.0.33`.
   - Replaced the template `src/` layout with the project's root structure (`app/`, `components/`, `store/`, `db/`, `hooks/`, `constants/`, `i18n/`, `utils/`, `types/`).
   - Generated offline synthesized `.wav` assets in `assets/sounds/` (`click.wav`, `bowl.wav`, `bell.wav`).
   - Added `eas.json` (`development`, `preview` APK, `production` AAB) and `jest.config.js`.
2. **Core Data Layer, Logic & Tests**
   - Built pure counting engine (`utils/counting.ts`) and local-timezone date/streak engine (`utils/date.ts`).
   - Built `db/database.ts` with `expo-sqlite` WAL mode, foreign keys, `counters` / `daily_logs` / `app_settings` tables, and initial seeding (`Morning Shiva Japa`, `Gayatri Mantra`, `Hare Krishna Maha Mantra`).
   - Built `store/useJapaStore.ts` with optimistic in-memory tap updates, 180ms debounced batched SQLite persistence, and immediate `flushPendingWrites()` on app background/inactive.
   - Added English & Hindi dictionaries (`i18n/en.ts`, `i18n/hi.ts`).
   - Wrote 11 Jest unit tests in `__tests__/counting.test.ts` — **11/11 passed**.
3. **Counting Screen & Visuals**
   - Implemented `MalaBeadsVisual.tsx` (up to 108 SVG beads + Sumero/Guru bead at 12 o'clock) and `ProgressRing.tsx`.
   - Implemented `app/counter/[id].tsx` with `onPressIn` lower-2/3 tap zone, Reanimated `.set(...)` pulse/aura animations, session timer & CPM, Pocket Lock Mode (1.2s long-press), Keep Screen Awake, Fullscreen Focus Mode, Left-Handed layout mirroring, manual edit, step size modal, and Milestone Celebration modal.
4. **Onboarding, Home & Create/Edit Form**
   - Implemented `app/_layout.tsx` (font loading, `GestureHandlerRootView`, `AppState` flush + midnight rollover check), `app/onboarding.tsx`, `components/CounterCard.tsx` (Gesture Handler pan swipe actions), `app/(tabs)/index.tsx` (summary strip, search, active/archived filters, reorder mode, undo snackbar, FAB), and `app/counter/form.tsx` (Mantra Library picker, live card preview, reminder time picker).
5. **Stats, Settings, Backup & Reminders**
   - Implemented `components/StatsCharts.tsx` (bar charts + 90-day SVG heatmap), `app/(tabs)/stats.tsx`, and `app/(tabs)/settings.tsx`.
6. **Verification & Static Analysis**
   - `npx tsc --noEmit`: fixed RN 0.88 `ColorValue` in `_layout.tsx`, `StyleSheet.absoluteFillObject` -> explicit inset bounds in `CounterCard.tsx` and `[id].tsx`, and `ViewToken` typing in `onboarding.tsx`. **Exited with code 0**.
   - `npm test` (`jest`): **11/11 tests passed** across 1 test suite.
   - `npm run lint` (`expo lint`): auto-configured `eslint.config.js` with `eslint-config-expo@~58.0.4`; fixed React Compiler rules (`SharedValue.set(...)` instead of `.value =` in `useCallback`, removed `useRef().current` access in `onboarding.tsx`, and `Array<T>` -> `T[]`). Re-ran `expo lint`: **0 errors, 0 warnings**.
7. **Web Bundling & `expo-audio` Migration**
   - Migrated `utils/feedback.ts` from deprecated `expo-av` to `expo-audio` (`createAudioPlayer` + `setAudioModeAsync`).
   - Isolated `expo-sqlite` strictly into `db/database.native.ts` (iOS/Android) and made `db/database.ts` the web/default `localStorage` persistence module (sharing `db/defaults.ts`) so Metro web bundling never attempts to resolve `expo-sqlite/web/worker.ts` -> `./wa-sqlite/wa-sqlite.wasm`.
   - Verified `npx expo export --platform web` and `npx expo export --platform android` bundle cleanly with exit code 0.
8. **Telugu Language & Expanded Multilingual Shloka Library**
   - Added full Telugu (`te`) translations in `i18n/te.ts` and registered `te` in Settings (`English`, `हिन्दी (Hindi)`, `తెలుగు (Telugu)`).
   - Installed `@expo-google-fonts/noto-sans-telugu` & `@expo-google-fonts/noto-serif-telugu` and loaded them in `app/_layout.tsx` with automatic script detection in `getScriptFontFamily()`.
   - Expanded `constants/mantras.ts` to 20 mantras & shlokas (including Venkateswara, Ganesha, Guru Brahma, Asato Ma, Sarve Bhavantu Sukhinah, Hanuman, Devi, Sahana Vavatu, Tvameva Mata) with Telugu, Devanagari, and English scripts + localized meanings, plus a language switcher and search inside the library modal.
9. **Add-Ons Implementation (`addons.md`, ending with Add-on #1)**
   - **Audio, Pacing & Reference Clips**: Generated 5 offline WAVs (`ghanta.wav`, `rudraksha.wav`, `shankha.wav`, `tanpura.wav`, `om_drone.wav`), added Tanpura / Om continuous drone loop with volume slider in Settings, per-counter guided pacing chimes (`pacingIntervalSec`), and per-counter reference pronunciation clip (`referenceAudioUri`) via `expo-document-picker` + `expo-audio`.
   - **Bead Material Themes**: Added SVG material gradients/textures in `MalaBeadsVisual.tsx` (`classic`, `rudraksha`, `tulsi`, `sphatik`, `lotus`).
   - **Sankalpa, Notes & 108 Namavali**: Added multi-day Sankalpa target & deadline tracking (`sankalpaTargetCount`, `sankalpaEndDate`) with Stats progress card, custom Mantra Notes / Phalashruti drawer, and 108 Ashtottara Namavali line-by-line chanting mode (`namavaliMode` + `constants/mantras.ts` built-in 108-name sets + custom lines).
   - **Regional Languages**: Added Tamil (`i18n/ta.ts`), Kannada (`i18n/kn.ts`), Malayalam (`i18n/ml.ts`), Bengali (`i18n/bn.ts`), Gujarati (`i18n/gu.ts`), and Odia (`i18n/or.ts`) dictionaries, Noto font subsets in `app/_layout.tsx` & `getScriptFontFamily()`, plus multilingual Mantra Library scripts.
   - **Auto-Backup, CSV/PDF Export & Biometric Lock**: Added daily JSON auto-backup to `Paths.document/backups` (retaining last 7 snapshots), CSV daily log export (`exportCsvLogsToShareSheet`), PDF Practice Report export (`exportPracticeReportPdfToShareSheet` via `expo-print`), and optional native `expo-local-authentication` App Lock + reset confirmation guard (`components/BiometricLockGate.tsx`, `utils/biometrics*.ts`).
   - **Android Native Config Plugins (`plugins/withVolumeButtonCounting.js`, `plugins/withAndroidSystemAddons.js`)**: Registered in `app.json` for hardware volume/media key counting (`JapaKeyEventModule.kt` / `MainActivity.kt` `dispatchKeyEvent`), Proximity Sensor wave counting (`JapaProximityModule.kt`), Android Home Screen AppWidget (`JapaSummaryWidgetProvider.kt` / `JapaWidgetModule.kt`), and Android Quick Settings Tile (`JapaQuickTileService.kt`), all synced safely via `utils/volumeButtons.ts` and `utils/nativeAddons.ts`.
10. **Futuristic HUD Polish & Built-In 108 Ashtottara Namavali Presets**
   - Added `components/FloatingDockTabBar.tsx` (sliding Reanimated pill indicator, glassmorphic floating dock), calm segmented pickers & bottom-sheet selectors in `Settings` and `Form`, circular swipe buttons + direct long-press drag reorder in `CounterCard`, and daily goal badges (`todayMalas/goalM`).
   - Redesigned `app/counter/[id].tsx` with 3-metric HUD, ambient glowing mala pad, active bead halo, live session telemetry pill, inline Drone toggle + Pacing indicator, and 4-button labeled dock.
   - Added built-in 108-name `namavali` presets in `constants/mantras.ts` (*Shiva Ashtottara* & *Venkateswara Ashtottara* across English/IAST, Hindi, and Telugu) with category filter pills (`All | Mantras | Shlokas | 108 Namavali`) and auto-enabling `namavaliMode` in `app/counter/form.tsx`.
   - Upgraded `Stats` segmented period bar + peak bar emphasis, `Home` telemetry header + segmented Active/Archived track, and `Onboarding` outer orbital halo rings.
11. **Complete Add-Ons Pack & Integration Test Expansion**
   - Enabled background drone playback (`enableBackgroundPlayback: true`, `UIBackgroundModes: ["audio"]` in `app.json`, `shouldPlayInBackground: true` in `utils/feedback.ts`) and unified Web + Native Drone Volume controls (`setSafeVolume`).
   - Added In-App Auto-Backup Snapshot Picker (`listAutoBackups`, `readAutoBackupPayload` in `utils/backup.ts` + Restore modal sheet in `app/(tabs)/settings.tsx`).
   - Expanded `constants/mantras.ts` with 4 more full 108-name Namavali sets (*Ganesha*, *Sri Lakshmi*, *Hanuman*, and *Vishnu* Ashtottara Shatanamavali in English/IAST, Hindi, and Telugu — 6 total 108-name sets) plus a `,` / `;` / `।` line splitter in `app/counter/form.tsx`.
   - Added Timed Japa Session Countdown Mode (`Off | 5m | 10m | 15m | 21m`) in `app/counter/[id].tsx` with live `MM:SS` HUD chip and completion chime.
   - Minimized `About & Privacy` in `app/(tabs)/settings.tsx` into a compact collapsible card with `OFFLINE` status pill and icon-led HUD headers.
   - Added `__tests__/store_and_backup.test.ts` validating 108-line parity across all 6 Namavali presets, sanitization, JSON backup round-trips, and full `useJapaStore` tap/pause/undo/reorder/import workflows.
12. **Checklist Batches 1–3 Full Implementation (`types/japa.ts`, `db/`, `store/`, `app/`, `components/`, `constants/`, `utils/`)**
   - **Batch 1**: Added per-counter `category`, `locked`, `hidden` privacy filter, `sittingTargetMalas`, `completionMessage`, `autoCountEnabled` metronome, `backgroundTint` watermarks (`none | lotus | mandala | aura`), `redoLastTap`, ETA to mala finish, jump-to-bead, Night Dimming (`nightDimLevel`), High Contrast theme + Color-Blind safe swatches (`constants/themes.ts`), font-style toggle, tap debounce slider, quarter-mala chimes, swipe-to-count, hold-to-repeat, Reduce Motion, and Daily Inspiration Card in Home.
   - **Batch 2**: Added Home list/grid view & sort modes (`custom | name | last_used | most_chanted`), recent counter badge + quick Resume button, swipeable `Archive` pill, Show Hidden toggle, Mantra Library deity filter (`shiva | vishnu | devi | ganesha | hanuman | universal`), favorite stars, user-saved Custom Presets, Quick Text/CSV-pipe Importer, mantra Share action, Landscape responsive layout on Counting Screen, and Web Notification API fallback banner (`utils/notifications.ts`).
   - **Batch 3**: Added `session_logs` SQLite/Web persistence & `SessionLog` journal modal (`Finish & Save Session` with mood & reflection note), Goal-Reached toast, Weekly/Monthly mala goals, Anushthan presets (`11d | 21d | 40d | 41d | 108d`) with Day-by-Day checklist grid & Dedication pill, Streak Freeze forgiveness (`0 | 1 | 2` days) in `calculateStreaks`, SVG `LineChart` toggle (`Bar | Line`), Date Range filter (`7D | 30D | 90D | All`), Time-of-Day breakdown & Yearly summary, Achievements badges, Two-Counter comparison card, Manual Past-Day History Editor (`+ Add Day` / edit / delete), and Stats Summary `Share.share`.
   - **Batch 4**: Added global Defaults & Schedule preferences (`defaultBeadsPerMala`, `defaultStepSize`, `timeFormat`, `firstDayOfWeek`, `dayRolloverHour`, `backupReminderDays`, `panchangRemindersEnabled`, `resetSettingsOnly`), audio controls (`chimeVolume`, `playsInSilentMode`, `voiceAnnounceInterval`), counter **Weekday Repeat** + **Second Daily Reminder**, Counting Screen **Interval Mindfulness Bell** (`Off | 1m | 3m | 5m`), offline **Lunar Panchang / Tithi calculator**, `components/JapaGuideModal.tsx` (Mala Rules, How-To, Panchang & Upcoming Sacred Days, Privacy & Changelog), notification permission shortcut, Android Widget `+1` quick-tap deep link, and Android launcher `shortcuts.xml`.
   - **Batch 5**: Added `expo-speech` offline TTS (bead milestone cues & Mantra Library pronunciation preview), `expo-sensors` Accelerometer Shake-to-Count / Reset, `react-native-view-shot` PNG image card sharing on Stats & Counting Screen, Landscape orientation support (`app.json` `"default"` + responsive side-by-side layout), `Tap Visual Shape` (`Ring | Orb | Compact`), `FirstUseGuideOverlay` 3-step coachmark, `timezoneOffsetMin` override, solar `Brahma Muhurta / Sunrise / Sunset` reminder presets, `Quiet Focus (DND Mute)`, interactive `+1 Bead` / `Snooze 10m` / `Streak Safeguard` / scheduled Panchang Tithi notifications, Android dynamic launcher shortcut for last-used counter, and `keyguard` widget category.

---

## 2. Addons & Installed Dependencies

### Core Runtime Addons
- `zustand` (`^5.1.0`) — lightweight reactive state store with debounced DB sync
- `expo-sqlite` (`~58.0.18`) — local-first SQLite database with exclusive transactions
- `react-native-reanimated` (`4.7.1`) & `react-native-gesture-handler` (`~3.3.0`) — 60fps tap pulse, completion aura, and swipe-to-reveal card actions
- `react-native-svg` (`15.16.0`) — circular progress rings, 108-bead mala ring, and 90-day heatmap
- `expo-haptics` (`~58.0.8`) — configurable light/medium/heavy tap haptics & completion patterns
- `expo-audio` — preloaded low-latency audio playback for `click.wav`, `bowl.wav`, `bell.wav` (replaces deprecated `expo-av`)
- `expo-notifications` (`~58.1.10`) — daily local reminder scheduling per counter
- `expo-keep-awake` (`~58.0.4`) — keeps screen awake during meditation sessions
- `expo-file-system` (`~58.0.15`), `expo-sharing` (`~58.0.24`), `expo-document-picker` (`~58.0.5`) — JSON backup export & import
- `@react-native-community/datetimepicker` (`9.2.1`) — native time picker for daily reminders
- `expo-updates` — OTA JavaScript/asset updates for EAS Workflows (`type: update`)
- `@expo-google-fonts/noto-sans-devanagari` & `@expo-google-fonts/noto-serif-devanagari` — crisp Devanagari mantra typography
- `@expo-google-fonts/noto-sans-telugu` & `@expo-google-fonts/noto-serif-telugu` — crisp Telugu mantra & shloka typography
- `@expo-google-fonts/noto-sans-tamil`, `@expo-google-fonts/noto-sans-kannada`, `@expo-google-fonts/noto-sans-malayalam`, `@expo-google-fonts/noto-sans-bengali`, `@expo-google-fonts/noto-sans-gujarati`, `@expo-google-fonts/noto-sans-oriya` — regional Indian script typography
- `expo-local-authentication` — biometric (fingerprint / Face ID) and device PIN app lock + reset guard (`BiometricLockGate.tsx`)
- `expo-print` — formatted HTML-to-PDF practice report export (`utils/backup.ts`)

### Dev & Quality Addons
- `jest` (`^30.5.2`), `ts-jest` (`^29.4.15`), `@types/jest` (`^30.0.0`)
- `eslint` (`^9.0.0`), `eslint-config-expo` (`~58.0.4`)

---

## 3. Things To Notice (Important Notes)

1. **Android Native Add-Ons (`plugins/withVolumeButtonCounting.js`, `plugins/withAndroidSystemAddons.js`)**:
   - Verified via `npx expo prebuild --platform android --clean --no-install` (`JapaKeyEventModule.kt`, `JapaProximityModule.kt`, `JapaWidgetModule.kt`, `JapaSummaryWidgetProvider.kt`, `JapaQuickTileService.kt`, `MainActivity.kt`, `MainApplication.kt`, `AndroidManifest.xml`). Active in Android **EAS / Dev Client / APK / AAB** builds (including Pocket Lock Mode) and safely no-ops in Expo Go and Web.
2. **Remaining iOS Native Extensions in `addons.md`**:
   - An iOS WidgetKit extension target (for Add-on #13) and iOS `MPRemoteCommandCenter` require Apple Developer Team signing / Xcode App Group provisioning on macOS. Android AppWidget, Quick Settings Tile, Volume/Media keys, and Proximity Sensor are all implemented.
2. **`expo-audio` Migration Completed**:
   - Replaced `expo-av` with `expo-audio` in `utils/feedback.ts` (`createAudioPlayer`, `seekTo(0)`, `play()`) to eliminate SDK deprecation warnings and support web + mobile consistently.
3. **Modern `expo-file-system` API**:
   - Expo SDK 58 uses the class-based `File` & `Paths` API (`new File(Paths.cache, ...)`) rather than legacy `FileSystem.documentDirectory` strings. `utils/backup.ts` is already written against this modern API.
4. **Local Notifications on Android/iOS**:
   - Local daily reminders work in standalone/dev builds (`eas build`), while Expo Go on newer Android SDKs has restrictions around notification channels/permissions — test reminders on a development build or APK for full fidelity.
5. **Custom App Icon & Adaptive APK Assets**:
   - Replaced placeholder Expo icons in `assets/images/` with bespoke Japa Mala + Lotus + `ॐ` artwork across `icon.png` (`1024x1024`), `android-icon-foreground.png` (`1024x1024` RGBA safe-zone), `android-icon-background.png` (`1024x1024`), `android-icon-monochrome.png` (`432x432` RGBA), `splash-icon.png` (`512x512` RGBA), and `favicon.png` (`48x48`).
6. **EAS Project Binding**:
   - Run `eas build:configure` once to bind your Expo account `extra.eas.projectId` into `app.json` before running `eas build`.

---

## 4. Suggestions for Future Enhancements

- **Real Studio Audio Samples**: Replace the synthesized `.wav` chimes in `assets/sounds/` with studio-recorded bronze ghanta, Tibetan singing bowl, and acoustic tanpura stems if desired.
- **iOS Native Extensions (macOS/Xcode Required)**: Add an iOS `WidgetKit` home screen extension (mirroring Android's `JapaSummaryWidgetProvider.kt`) and `MPRemoteCommandCenter` lock-screen media key support once Apple Developer Team signing is configured.

---

## 5. Required Files Inventory

- **Config & Build**: `app.json`, `package.json`, `tsconfig.json`, `eas.json`, `jest.config.js`, `eslint.config.js`, `.gitignore`, `.eas/workflows/deploy.yml`, `.github/workflows/ci.yml`, `plugins/withVolumeButtonCounting.js`, `plugins/withAndroidSystemAddons.js`
- **Docs**: `README.md`, `AGENTS.md`, `addons.md`
- **Screens (`app/`)**:
  - `app/_layout.tsx`
  - `app/onboarding.tsx`
  - `app/(tabs)/_layout.tsx`
  - `app/(tabs)/index.tsx`
  - `app/(tabs)/stats.tsx`
  - `app/(tabs)/settings.tsx`
  - `app/counter/[id].tsx`
  - `app/counter/form.tsx`
- **Components (`components/`)**:
  - `components/BiometricLockGate.tsx`
  - `components/CounterCard.tsx`
  - `components/CounterIcon.tsx`
  - `components/FloatingDockTabBar.tsx`
  - `components/MalaBeadsVisual.tsx`
  - `components/ProgressRing.tsx`
  - `components/StatsCharts.tsx`
  - `components/ConfirmModal.tsx`
  - `components/FirstUseGuideOverlay.tsx`
  - `components/JapaGuideModal.tsx`
- **State & Persistence (`store/`, `db/`)**:
  - `store/useJapaStore.ts`
  - `db/database.native.ts` (iOS/Android SQLite), `db/database.ts` (Web/default `localStorage`), `db/defaults.ts`
- **Logic & Utilities (`utils/`, `hooks/`, `constants/`, `i18n/`, `types/`)**:
  - `types/japa.ts`
  - `utils/counting.ts`, `utils/date.ts`, `utils/feedback.ts`, `utils/notifications.ts`, `utils/backup.ts`, `utils/biometrics.ts`, `utils/biometrics.native.ts`, `utils/volumeButtons.ts`, `utils/nativeAddons.ts`
  - `hooks/useThemePalette.ts`, `hooks/useTranslation.ts`
  - `constants/themes.ts`, `constants/mantras.ts`
  - `i18n/en.ts`, `i18n/hi.ts`, `i18n/te.ts`, `i18n/ta.ts`, `i18n/kn.ts`, `i18n/ml.ts`, `i18n/bn.ts`, `i18n/gu.ts`, `i18n/or.ts`, `i18n/index.ts`
- **Assets & Tests**:
  - `assets/sounds/bell.wav`, `assets/sounds/bowl.wav`, `assets/sounds/click.wav`, `assets/sounds/ghanta.wav`, `assets/sounds/rudraksha.wav`, `assets/sounds/shankha.wav`, `assets/sounds/tanpura.wav`, `assets/sounds/om_drone.wav`
  - `__tests__/counting.test.ts`, `__tests__/store_and_backup.test.ts`
