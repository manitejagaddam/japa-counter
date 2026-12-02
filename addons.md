# Japa Counter — Possible Add-Ons & Future Enhancements

This document lists practical add-ons you can build on top of **Japa Counter** while keeping the app calm, lightweight, and 100% local-first on your phone.

---

## 1. Counting & Hands-Free Hardware Add-Ons

1. **✅ Implemented — Android Hardware Volume-Button Counting (Eyes-Closed Japa)**
   - **What it does**: Press Volume Up / Volume Down to count `+1` while the phone is in your pocket or **Pocket Lock Mode** is active.
   - **Implementation**: Built via `plugins/withVolumeButtonCounting.js` (registered in `app.json`), `utils/volumeButtons.ts`, and `app/counter/[id].tsx`, with toggle in `app/(tabs)/settings.tsx`. Works on Android EAS / Dev Client / APK / AAB builds and degrades safely in Expo Go / Web.
   - **Offline**: 100% local.

2. **✅ Implemented (Android) — Bluetooth Media / Earbud Tap Counting**
   - **What it does**: Count beads using Play/Pause / Headset Hook media keys on Android via the same `JapaKeyEventModule` `dispatchKeyEvent` hook (`KEYCODE_HEADSETHOOK` & `KEYCODE_MEDIA_PLAY_PAUSE`).
   - **Offline**: 100% local.

3. **✅ Implemented (Android) — Proximity Sensor / Face-Down Wave Counting**
   - **What it does**: Place the phone on a mat and wave a hand above the proximity sensor to count `+1` without touching the screen (even while **Pocket Lock Mode** is active).
   - **Implementation**: Built via `plugins/withAndroidSystemAddons.js` (`JapaProximityModule.kt`), `utils/nativeAddons.ts`, `app/counter/[id].tsx`, and Settings toggle in `app/(tabs)/settings.tsx`. Works on Android EAS / Dev Client / APK / AAB builds and degrades safely in Expo Go / Web.

4. **✅ Implemented — Guided Tempo / Pacing Chime**
   - **What it does**: Optional gentle rhythmic cue (e.g., every 4–8 seconds) to help maintain a steady chanting rhythm without rushing.
   - **How to build**: Add `pacingIntervalSec` per counter and trigger soft haptic/click inside `app/counter/[id].tsx`.

---

## 2. Audio, Voice & Chanting Add-Ons

5. **✅ Implemented — Authentic Studio Chimes & Mala Bead Sounds** (`ghanta.wav`, `rudraksha.wav`, `shankha.wav`)
   - **What it does**: Replace or expand the 3 synthesized WAV sounds (`assets/sounds/bell.wav`, `bowl.wav`, `click.wav`) with real bronze temple *ghanta*, *rudraksha* bead rustle, *tanpura* drone, or conch (*shankha*) chimes.
   - **How to build**: Drop `.wav` / `.mp3` files into `assets/sounds/`, register them in `SOUND_ASSETS` (`utils/feedback.ts`), and add options in `app/(tabs)/settings.tsx`.

6. **✅ Implemented — Background Tanpura / Om Drone Loop** (`tanpura.wav`, `om_drone.wav` + Settings volume control)
   - **What it does**: Optional subtle, continuous Tanpura or soft Om hum while on the Counting Screen, with independent volume control.
   - **How to build**: Add a looping `AudioPlayer` instance in `utils/feedback.ts` using `expo-audio` (`player.loop = true`) with a toggle in `app/counter/[id].tsx`.

7. **✅ Implemented — Mantra Audio Reference Clip (Per Counter)**
   - **What it does**: Play a short pronunciation audio sample for beginners learning a new shloka or mantra.
   - **How to build**: Optional `audioUri` field on `Counter` (`types/japa.ts` + `db/database.native.ts`) picked from local phone files via `expo-document-picker`.

---

## 3. Mala Visuals & Customization Add-Ons

8. **✅ Implemented — Bead Material Themes (Rudraksha, Tulsi, Sphatik, Lotus Seed)**
   - **What it does**: Customize the visual appearance of the 108 beads in `components/MalaBeadsVisual.tsx` (wood-grain rudraksha, warm tulsi beads, translucent crystal sphatik, sandalwood).
   - **How to build**: Add `beadStyle` to `AppSettings` (`types/japa.ts`) and SVG radial gradients / textures in `components/MalaBeadsVisual.tsx`.

9. **✅ Implemented — Sankalpa (Vow / Multi-Day Challenge) Tracker**
   - **What it does**: Set a multi-day vow such as *"40-day Mandala — 11 malas/day"* or *"1,25,000 Gayatri Japa Purashcharana"* with a countdown of remaining chants, days left, and daily target pace.
   - **How to build**: Add `sankalpaTargetCount` and `sankalpaEndDate` columns to `counters` in `db/database.native.ts` and render a progress card in `app/(tabs)/stats.tsx`.

10. **✅ Implemented — Custom Mantra Notes & Phalashruti**
    - **What it does**: Attach personal reflection notes, lineage notes, or auspicious days (*Ekadashi*, *Pradosham*, *Purnima*) per counter.
    - **How to build**: Add an optional `notes` text field in `app/counter/form.tsx` and collapsible notes drawer on `app/counter/[id].tsx`.

---

## 4. Regional Languages & Shloka Library Add-Ons

11. **✅ Implemented — Additional Indian Languages & Scripts (Tamil, Kannada, Malayalam, Bengali, Gujarati, Odia)**
    - **What it does**: Full app UI + Mantra/Shloka Library support for **Tamil (தமிழ்)**, **Kannada (ಕನ್ನಡ)**, **Malayalam (മലയാളം)**, **Bengali (বাংলা)**, **Gujarati (ગુજરાતી)**, and **Odia (ଓଡ଼ିଆ)**.
    - **How to build**: Add dictionary files under `i18n/` matching `TranslationKey` from `i18n/en.ts`, register them in `i18n/index.ts` and `app/(tabs)/settings.tsx`, add script font subsets in `app/_layout.tsx` + `getScriptFontFamily()` in `constants/themes.ts`, and expand `constants/mantras.ts`.

12. **✅ Implemented — Stotra / Ashtottara (108 Names) Line-by-Line Reader**
    - **What it does**: Advance through **108 Namavali lines** (e.g., *Sri Venkateswara Ashtottara*, *Shiva Ashtottara*, *Lalita Sahasranama* slices) where each tap advances both the bead (`1/108` → `108/108`) AND highlights the next sacred name on screen!
    - **How to build**: Add an optional `lines?: string[]` array to `Counter`; in `app/counter/[id].tsx`, display `lines[currentBead % lines.length]` above the mala ring.

---

## 5. System Integration & Utility Add-Ons (All Local-First)

13. **✅ Implemented (Android AppWidget) — Home Screen Widget**
    - **What it does**: Glanceable Android home screen widget showing your pinned counter's today's malas, chants, current streak, and a one-tap deep link (`japacounter://counter/<id>`) straight into that counter. *(iOS WidgetKit extension requires an Apple Developer Team ID & Xcode App Group signing target.)*

14. **✅ Implemented — Android Quick Settings Tile & Lock-Screen Shortcut**
    - **What it does**: Open your primary japa counter in one swipe from the Android Quick Settings shade (`JapaQuickTileService.kt` linking via `japacounter://counter/<id>`).

15. **✅ Implemented — Scheduled Auto-Backup to Phone Documents Folder**
    - **What it does**: Automatically write a local JSON snapshot to `Paths.document` once a day or week (keeping the last 7 snapshots) so history is safe even before manual exports.
    - **How to build**: Use `expo-file-system` (`File`, `Paths.document`) via `utils/backup.ts` triggered during `initialize()` in `store/useJapaStore.ts`.

16. **✅ Implemented (CSV & PDF) — CSV / PDF Practice Log Export**
    - **What it does**: Export daily japa logs as a `.csv` spreadsheet or formatted **PDF Practice Report** (`expo-print`) alongside JSON backup.
    - **How to build**: Format `dailyLogs` into CSV in `utils/backup.ts` and share via `expo-sharing`.

17. **✅ Implemented — Biometric / PIN Lock for App Access & Reset Guards**
    - **What it does**: Optional local lock (`expo-local-authentication`) on app launch/resume and before destructive counter/app resets.
    - **How to build**: Install `expo-local-authentication` and gate reset/open actions in `app/(tabs)/settings.tsx` and `app/counter/[id].tsx`.

---

## Recommended Next Add-Ons (Highest Value, Lowest Effort)
1. **108 Namavali Line-by-Line Mode** (uses existing SQLite + `app/counter/[id].tsx`, zero extra native modules)
2. **Sankalpa / Multi-Day Vow Progress** (pure TypeScript + SQLite column addition)
3. **Additional Regional Languages (Tamil / Kannada / Malayalam)** (follows the exact `i18n/te.ts` + Noto subpath font pattern already in place)
4. **Custom Audio Samples & Tanpura Loop** (uses `expo-audio` already installed)
