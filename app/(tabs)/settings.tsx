import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '@/components/ConfirmModal';
import { JapaGuideModal } from '@/components/JapaGuideModal';
import { ACCENT_COLORS, COLOR_BLIND_ACCENT_COLORS } from '@/constants/themes';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import {
  BeadStyle,
  DroneChoice,
  HapticIntensity,
  LanguageCode,
  SoundChoice,
  ThemeMode,
} from '@/types/japa';
import {
  AutoBackupEntry,
  exportBackupToShareSheet,
  exportCsvLogsToShareSheet,
  exportPracticeReportPdfToShareSheet,
  listAutoBackups,
  pickAndParseBackup,
  readAutoBackupPayload,
} from '@/utils/backup';
import {
  isBiometricOrPinAvailable,
  promptBiometricUnlock,
} from '@/utils/biometrics';
import { formatReminderTime } from '@/utils/date';
import {
  configureFeedbackAudio,
  playSoundInstant,
  startDroneLoop,
  stopDroneLoop,
  triggerTapHaptic,
  updateDroneVolume,
} from '@/utils/feedback';
import {
  getNotificationPermissionStatus,
  openAppNotificationSettings,
} from '@/utils/notifications';

export default function SettingsScreen() {
  const palette = useThemePalette();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const settings = useJapaStore((s) => s.settings);
  const counters = useJapaStore((s) => s.counters);
  const dailyLogs = useJapaStore((s) => s.dailyLogs);
  const sessionLogs = useJapaStore((s) => s.sessionLogs);
  const updateSettings = useJapaStore((s) => s.updateSettings);
  const resetSettingsOnly = useJapaStore((s) => s.resetSettingsOnly);
  const flushPendingWrites = useJapaStore((s) => s.flushPendingWrites);
  const importBackup = useJapaStore((s) => s.importBackup);
  const resetAllData = useJapaStore((s) => s.resetAllData);

  const [milestonesInput, setMilestonesInput] = useState(settings.milestones.join(', '));
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmResetSettingsOpen, setConfirmResetSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [notifStatus, setNotifStatus] = useState<'granted' | 'denied' | 'web'>('web');
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const [autoSnapshots, setAutoSnapshots] = useState<AutoBackupEntry[]>([]);
  const [pickerModal, setPickerModal] = useState<
    'language' | 'tapSound' | 'completionSound' | 'export' | 'restore' | null
  >(null);

  useEffect(() => {
    void getNotificationPermissionStatus().then(setNotifStatus);
  }, []);

  const saveMilestones = () => {
    const parsed = milestonesInput
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n >= 1);
    const uniqueSorted = Array.from(new Set(parsed)).sort((a, b) => a - b);
    if (uniqueSorted.length > 0) {
      void updateSettings({ milestones: uniqueSorted });
      setMilestonesInput(uniqueSorted.join(', '));
    }
  };

  const handleExport = async () => {
    await flushPendingWrites();
    try {
      const shared = await exportBackupToShareSheet(counters, dailyLogs, settings, sessionLogs);
      if (shared) {
        Alert.alert(t('app_name'), t('export_success'));
      }
    } catch {
      Alert.alert(t('app_name'), t('import_error'));
    }
  };

  const handleExportCsv = async () => {
    await flushPendingWrites();
    try {
      const shared = await exportCsvLogsToShareSheet(counters, dailyLogs);
      if (shared) {
        Alert.alert(t('app_name'), t('export_success'));
      }
    } catch {
      Alert.alert(t('app_name'), t('import_error'));
    }
  };

  const handleExportPdf = async () => {
    await flushPendingWrites();
    try {
      const shared = await exportPracticeReportPdfToShareSheet(counters, dailyLogs);
      if (shared && Platform.OS !== 'web') {
        Alert.alert(t('app_name'), t('export_success'));
      }
    } catch {
      Alert.alert(t('app_name'), t('import_error'));
    }
  };

  const handleToggleBiometricLock = async (nextValue: boolean) => {
    if (!nextValue) {
      await updateSettings({ biometricLockEnabled: false });
      return;
    }
    const available = await isBiometricOrPinAvailable();
    if (!available) {
      Alert.alert(t('app_name'), t('biometric_unavailable'));
      return;
    }
    const ok = await promptBiometricUnlock(t('biometric_unlock_prompt'));
    if (ok) {
      await updateSettings({ biometricLockEnabled: true });
    }
  };

  const handleImport = async () => {
    try {
      const payload = await pickAndParseBackup();
      if (!payload) return;
      const count = await importBackup(payload);
      setMilestonesInput(useJapaStore.getState().settings.milestones.join(', '));
      Alert.alert(t('app_name'), t('import_success', { count }));
    } catch {
      Alert.alert(t('app_name'), t('import_error'));
    }
  };

  const openSnapshotsSheet = () => {
    setAutoSnapshots(listAutoBackups());
    setPickerModal('restore');
  };

  const handleRestoreSnapshot = async (snapshot: AutoBackupEntry) => {
    try {
      const payload = await readAutoBackupPayload(snapshot.uri);
      const count = await importBackup(payload);
      setMilestonesInput(useJapaStore.getState().settings.milestones.join(', '));
      setPickerModal(null);
      Alert.alert(t('app_name'), t('import_success', { count }));
    } catch {
      Alert.alert(t('app_name'), t('import_error'));
    }
  };

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'light', label: t('theme_light') },
    { id: 'dark', label: t('theme_dark') },
    { id: 'amoled', label: t('theme_amoled') },
    { id: 'saffron', label: t('theme_saffron') },
    { id: 'high_contrast', label: 'Hi-Con' },
  ];

  const soundOptions: { id: SoundChoice; label: string }[] = [
    { id: 'bell', label: t('sound_bell') },
    { id: 'bowl', label: t('sound_bowl') },
    { id: 'click', label: t('sound_click') },
    { id: 'ghanta', label: t('sound_ghanta') },
    { id: 'rudraksha', label: t('sound_rudraksha') },
    { id: 'shankha', label: t('sound_shankha') },
    { id: 'none', label: t('sound_none') },
  ];

  const droneOptions: { id: DroneChoice; label: string }[] = [
    { id: 'none', label: t('drone_none') },
    { id: 'tanpura', label: t('drone_tanpura') },
    { id: 'om', label: t('drone_om') },
  ];

  const hapticOptions: { id: HapticIntensity; label: string }[] = [
    { id: 'light', label: t('haptic_light') },
    { id: 'medium', label: t('haptic_medium') },
    { id: 'heavy', label: t('haptic_heavy') },
  ];

  const beadOptions: { id: BeadStyle; label: string; dotColor: string }[] = [
    { id: 'classic', label: t('bead_classic'), dotColor: settings.accentColor },
    { id: 'rudraksha', label: t('bead_rudraksha'), dotColor: '#7D431D' },
    { id: 'tulsi', label: t('bead_tulsi'), dotColor: '#B88652' },
    { id: 'sphatik', label: t('bead_sphatik'), dotColor: '#C5D8E8' },
    { id: 'lotus', label: t('bead_lotus'), dotColor: '#D97C8B' },
  ];

  const langOptions: { id: LanguageCode; label: string }[] = [
    { id: 'en', label: t('lang_en') },
    { id: 'hi', label: t('lang_hi') },
    { id: 'te', label: t('lang_te') },
    { id: 'ta', label: t('lang_ta') },
    { id: 'kn', label: t('lang_kn') },
    { id: 'ml', label: t('lang_ml') },
    { id: 'bn', label: t('lang_bn') },
    { id: 'gu', label: t('lang_gu') },
    { id: 'or', label: t('lang_or') },
  ];

  const activeReminders = counters.filter((c) => !c.archived);
  const selectedLangLabel =
    langOptions.find((l) => l.id === settings.language)?.label ?? t('lang_en');
  const selectedTapSoundLabel =
    soundOptions.find((s) => s.id === settings.tapSound)?.label ?? t('sound_click');
  const selectedCompletionSoundLabel =
    soundOptions.find((s) => s.id === settings.completionSound)?.label ?? t('sound_bell');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('settings_title')}</Text>
          <View
            style={[
              styles.headerBadge,
              { backgroundColor: `${palette.success}16`, borderColor: `${palette.success}40` },
            ]}>
            <View style={[styles.headerDot, { backgroundColor: palette.success }]} />
            <Text style={[styles.headerBadgeText, { color: palette.success }]}>OFFLINE</Text>
          </View>
        </View>

        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: `${palette.accent}18` }]}>
              <Ionicons name="color-palette-outline" size={14} color={palette.accent} />
            </View>
            <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
              {t('section_appearance')}
            </Text>
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('theme_label')}
          </Text>
          <View
            style={[
              styles.segmentedTrack,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {themeOptions.map((opt) => {
              const selected = settings.theme === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => void updateSettings({ theme: opt.id })}
                  style={[
                    styles.segmentedItem,
                    selected && { backgroundColor: palette.accent },
                  ]}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.segmentedText,
                      { color: selected ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            Tap Pad Visual Style
          </Text>
          <View
            style={[
              styles.segmentedTrack,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {(
              [
                { id: 'ring', lbl: 'Ring' },
                { id: 'orb', lbl: 'Orb' },
                { id: 'compact', lbl: 'Compact' },
              ] as const
            ).map((opt) => {
              const selected = (settings.tapButtonShape ?? 'ring') === opt.id;
              return (
                <Pressable
                  key={`shape-${opt.id}`}
                  onPress={() => void updateSettings({ tapButtonShape: opt.id })}
                  style={[
                    styles.segmentedItem,
                    selected && { backgroundColor: palette.accent },
                  ]}>
                  <Text
                    style={[
                      styles.segmentedText,
                      { color: selected ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {opt.lbl}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('accent_color_label')}
          </Text>
          <View style={styles.swatchRow}>
            {(settings.colorBlindSafe ? COLOR_BLIND_ACCENT_COLORS : ACCENT_COLORS).map((hex) => (
              <Pressable
                key={hex}
                hitSlop={4}
                onPress={() => void updateSettings({ accentColor: hex })}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: hex,
                    borderColor: settings.accentColor === hex ? palette.text : 'transparent',
                  },
                ]}>
                {settings.accentColor === hex ? (
                  <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                ) : null}
              </Pressable>
            ))}
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border, marginTop: 2 }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Color-Blind Safe Palette
              </Text>
            </View>
            <Switch
              value={Boolean(settings.colorBlindSafe)}
              onValueChange={(val) => {
                const nextSwatches = val ? COLOR_BLIND_ACCENT_COLORS : ACCENT_COLORS;
                void updateSettings({
                  colorBlindSafe: val,
                  accentColor: nextSwatches[0],
                });
              }}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Reduce Motion
              </Text>
            </View>
            <Switch
              value={Boolean(settings.reduceMotion)}
              onValueChange={(val) => void updateSettings({ reduceMotion: val })}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('bead_style_label')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.beadStrip}>
            {beadOptions.map((opt) => {
              const selected = settings.beadStyle === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => void updateSettings({ beadStyle: opt.id })}
                  style={[
                    styles.beadPill,
                    {
                      backgroundColor: selected ? palette.accent : palette.surfaceMuted,
                    },
                  ]}>
                  <View
                    style={[
                      styles.beadDot,
                      {
                        backgroundColor: opt.dotColor,
                        borderColor: selected ? '#FFFFFF' : palette.border,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? '#FFFFFF' : palette.text },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => setPickerModal('language')}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="language-outline" size={19} color={palette.accent} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('language_label')}
              </Text>
            </View>
            <View style={styles.selectorRight}>
              <Text style={[styles.selectorValue, { color: palette.textSecondary }]} numberOfLines={1}>
                {selectedLangLabel}
              </Text>
              <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
            </View>
          </Pressable>
        </View>

        {/* Sound & Haptics */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: `${palette.accent}18` }]}>
              <Ionicons name="pulse-outline" size={14} color={palette.accent} />
            </View>
            <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
              {t('section_feedback')}
            </Text>
          </View>

          <Pressable
            onPress={() => setPickerModal('tapSound')}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopWidth: 0, paddingTop: 4, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="volume-medium-outline" size={19} color={palette.accent} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('tap_sound_label')}
              </Text>
            </View>
            <View style={styles.selectorRight}>
              <Text style={[styles.selectorValue, { color: palette.textSecondary }]} numberOfLines={1}>
                {selectedTapSoundLabel}
              </Text>
              <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => setPickerModal('completionSound')}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="notifications-outline" size={19} color={palette.accent} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('completion_sound_label')}
              </Text>
            </View>
            <View style={styles.selectorRight}>
              <Text style={[styles.selectorValue, { color: palette.textSecondary }]} numberOfLines={1}>
                {selectedCompletionSoundLabel}
              </Text>
              <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
            </View>
          </Pressable>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('drone_label')}
          </Text>
          <View
            style={[
              styles.segmentedTrack,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {droneOptions.map((opt) => {
              const selected = settings.droneSound === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    void updateSettings({ droneSound: opt.id });
                    if (opt.id === 'none') {
                      stopDroneLoop();
                    } else {
                      startDroneLoop(opt.id, settings.droneVolume);
                      setTimeout(() => stopDroneLoop(), 1800);
                    }
                  }}
                  style={[
                    styles.segmentedItem,
                    selected && { backgroundColor: palette.accent },
                  ]}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.segmentedText,
                      { color: selected ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {settings.droneSound !== 'none' ? (
            <View style={styles.droneVolRow}>
              <Text style={[styles.droneVolLabel, { color: palette.textMuted }]}>
                {t('drone_volume')}
              </Text>
              <View
                style={[
                  styles.droneVolTrack,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}>
                {[0.2, 0.4, 0.65, 0.9].map((vol) => {
                  const active = Math.abs(settings.droneVolume - vol) < 0.08;
                  return (
                    <Pressable
                      key={vol}
                      onPress={() => {
                        void updateSettings({ droneVolume: vol });
                        updateDroneVolume(vol);
                      }}
                      style={[
                        styles.droneVolBtn,
                        active && { backgroundColor: palette.accent },
                      ]}>
                      <Text
                        style={[
                          styles.droneVolText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {Math.round(vol * 100)}%
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.droneVolRow}>
            <Text style={[styles.droneVolLabel, { color: palette.textMuted }]}>
              Master Chime Volume
            </Text>
            <View
              style={[
                styles.droneVolTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[0.3, 0.55, 0.8, 1].map((vol) => {
                const active = Math.abs((settings.chimeVolume ?? 0.8) - vol) < 0.08;
                return (
                  <Pressable
                    key={`ch-${vol}`}
                    onPress={() => {
                      void updateSettings({ chimeVolume: vol });
                      void configureFeedbackAudio({ chimeVolume: vol });
                    }}
                    style={[
                      styles.droneVolBtn,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.droneVolText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {Math.round(vol * 100)}%
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {Platform.OS !== 'web' && (
            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  Play Audio in Silent Mode
                </Text>
                <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                  Bypass phone silent switch during japa
                </Text>
              </View>
              <Switch
                value={Boolean(settings.playsInSilentMode)}
                onValueChange={(val) => {
                  void updateSettings({ playsInSilentMode: val });
                  void configureFeedbackAudio({ playsInSilentMode: val });
                }}
                trackColor={{ false: palette.border, true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Voice Count Cue
              </Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Speak bead milestones aloud offline
              </Text>
            </View>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[0, 54, 108].map((iv) => {
                const active = (settings.voiceAnnounceInterval ?? 0) === iv;
                return (
                  <Pressable
                    key={`vc-${iv}`}
                    onPress={() => void updateSettings({ voiceAnnounceInterval: iv })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {iv === 0 ? 'Off' : iv}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Quiet Focus (DND Mute)
              </Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Silence audio chimes when DND / silent focus needed
              </Text>
            </View>
            <Switch
              value={Boolean(settings.quietRespectDnd)}
              onValueChange={(val) => void updateSettings({ quietRespectDnd: val })}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          {Platform.OS !== 'web' && (
            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  Shake Gesture
                </Text>
                <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                  Count or reset mala by shaking phone
                </Text>
              </View>
              <View
                style={[
                  styles.segmentedTrack,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}>
                {(
                  [
                    { id: 'none', lbl: 'Off' },
                    { id: 'count', lbl: '+1' },
                    { id: 'reset', lbl: 'Reset' },
                  ] as const
                ).map((sh) => {
                  const active = (settings.shakeAction ?? 'none') === sh.id;
                  return (
                    <Pressable
                      key={`shk-${sh.id}`}
                      onPress={() => void updateSettings({ shakeAction: sh.id })}
                      style={[
                        styles.segmentedItem,
                        active && { backgroundColor: palette.accent },
                      ]}>
                      <Text
                        style={[
                          styles.segmentedText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {sh.lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('haptic_intensity_label')}
          </Text>
          <View
            style={[
              styles.segmentedTrack,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {hapticOptions.map((opt) => {
              const selected = settings.hapticIntensity === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    void updateSettings({ hapticIntensity: opt.id });
                    triggerTapHaptic(opt.id);
                  }}
                  style={[
                    styles.segmentedItem,
                    selected && { backgroundColor: palette.accent },
                  ]}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.segmentedText,
                      { color: selected ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('milestones_label')}
          </Text>
          <View style={styles.milestoneRow}>
            <TextInput
              value={milestonesInput}
              onChangeText={setMilestonesInput}
              onBlur={saveMilestones}
              style={[
                styles.input,
                {
                  flex: 1,
                  color: palette.text,
                  borderColor: palette.border,
                  backgroundColor: palette.background,
                },
              ]}
            />
            <Pressable
              onPress={saveMilestones}
              style={[styles.saveSmallBtn, { backgroundColor: palette.accent }]}>
              <Text style={styles.saveSmallBtnText}>{t('save')}</Text>
            </Pressable>
          </View>
          <Text style={[styles.hintText, { color: palette.textMuted }]}>
            {t('milestones_hint')}
          </Text>
        </View>

        {/* Practice Defaults & Schedule */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: `${palette.accent}18` }]}>
              <Ionicons name="options-outline" size={14} color={palette.accent} />
            </View>
            <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
              DEFAULTS & SCHEDULE
            </Text>
          </View>

          <View style={[styles.switchRow, { borderTopWidth: 0, paddingTop: 2 }]}>
            <Text style={[styles.switchTitle, { color: palette.text }]}>Default Beads / Mala</Text>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[9, 27, 54, 108].map((b) => {
                const active = (settings.defaultBeadsPerMala ?? 108) === b;
                return (
                  <Pressable
                    key={`db-${b}`}
                    onPress={() => void updateSettings({ defaultBeadsPerMala: b })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {b}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <Text style={[styles.switchTitle, { color: palette.text }]}>Default Step Size</Text>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[1, 2, 3, 5].map((st) => {
                const active = (settings.defaultStepSize ?? 1) === st;
                return (
                  <Pressable
                    key={`ds-${st}`}
                    onPress={() => void updateSettings({ defaultStepSize: st })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      +{st}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <Text style={[styles.switchTitle, { color: palette.text }]}>Time Format</Text>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {(['12h', '24h'] as const).map((fmt) => {
                const active = (settings.timeFormat ?? '12h') === fmt;
                return (
                  <Pressable
                    key={fmt}
                    onPress={() => void updateSettings({ timeFormat: fmt })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {fmt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <Text style={[styles.switchTitle, { color: palette.text }]}>Week Starts On</Text>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[
                { val: 1 as const, lbl: 'Mon' },
                { val: 0 as const, lbl: 'Sun' },
              ].map((w) => {
                const active = (settings.firstDayOfWeek ?? 1) === w.val;
                return (
                  <Pressable
                    key={w.lbl}
                    onPress={() => void updateSettings({ firstDayOfWeek: w.val })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {w.lbl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>Day Rollover Hour</Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Late-night sadhana end hour
              </Text>
            </View>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[
                { hr: 0, lbl: '12a' },
                { hr: 3, lbl: '3a' },
                { hr: 4, lbl: '4a' },
                { hr: 5, lbl: '5a' },
              ].map((opt) => {
                const active = (settings.dayRolloverHour ?? 0) === opt.hr;
                return (
                  <Pressable
                    key={`rh-${opt.hr}`}
                    onPress={() => void updateSettings({ dayRolloverHour: opt.hr })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {opt.lbl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>Timezone Override</Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Pin fixed UTC offset while traveling
              </Text>
            </View>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[
                { min: null, lbl: 'Auto' },
                { min: 330, lbl: 'IST' },
                { min: 0, lbl: 'UTC' },
                { min: -300, lbl: 'EST' },
              ].map((tz) => {
                const active = (settings.timezoneOffsetMin ?? null) === tz.min;
                return (
                  <Pressable
                    key={`tz-${String(tz.min ?? 'auto')}`}
                    onPress={() => void updateSettings({ timezoneOffsetMin: tz.min })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {tz.lbl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>Show & Alert Panchang</Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Ekadashi, Purnima & Amavasya local alerts
              </Text>
            </View>
            <Switch
              value={Boolean(settings.panchangRemindersEnabled)}
              onValueChange={(val) => void updateSettings({ panchangRemindersEnabled: val })}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          {Platform.OS !== 'web' && (
            <>
              <View style={[styles.switchRow, { borderColor: palette.border }]}>
                <View style={styles.switchLeft}>
                  <Text style={[styles.switchTitle, { color: palette.text }]}>Reminder Sound</Text>
                  <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                    Play chime on scheduled mantra alerts
                  </Text>
                </View>
                <Switch
                  value={settings.reminderSoundEnabled !== false}
                  onValueChange={(val) => void updateSettings({ reminderSoundEnabled: val })}
                  trackColor={{ false: palette.border, true: palette.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.switchRow, { borderColor: palette.border }]}>
                <View style={styles.switchLeft}>
                  <Text style={[styles.switchTitle, { color: palette.text }]}>
                    Evening Streak Safeguard
                  </Text>
                  <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                    8:30 PM daily nudge to keep streak alive
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.streakReminderEnabled)}
                  onValueChange={(val) => void updateSettings({ streakReminderEnabled: val })}
                  trackColor={{ false: palette.border, true: palette.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.switchRow, { borderColor: palette.border }]}>
                <View style={styles.switchLeft}>
                  <Text style={[styles.switchTitle, { color: palette.text }]}>
                    Live Session Notification
                  </Text>
                  <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                    Pin +1 Bead & count to notification shade
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.persistentSessionNotification)}
                  onValueChange={(val) =>
                    void updateSettings({ persistentSessionNotification: val })
                  }
                  trackColor={{ false: palette.border, true: palette.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </>
          )}

          {Platform.OS !== 'web' && (
            <Pressable
              onPress={() => void openAppNotificationSettings()}
              style={({ pressed }) => [
                styles.selectorRow,
                { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
              ]}>
              <View style={styles.selectorLeft}>
                <Ionicons name="notifications-circle-outline" size={19} color={palette.accent} />
                <Text style={[styles.selectorLabel, { color: palette.text }]}>
                  Notification Permissions
                </Text>
              </View>
              <View style={styles.selectorRight}>
                <Text style={[styles.selectorValue, { color: palette.textSecondary }]}>
                  {notifStatus === 'granted' ? 'Granted' : 'Open OS Settings'}
                </Text>
                <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
              </View>
            </Pressable>
          )}
        </View>

        {/* Daily Reminders Summary per Counter */}
        {activeReminders.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconBox, { backgroundColor: `${palette.accent}18` }]}>
                <Ionicons name="alarm-outline" size={14} color={palette.accent} />
              </View>
              <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                {t('section_reminder')}
              </Text>
            </View>
            {activeReminders.map((c, idx) => (
              <Pressable
                key={c.id}
                onPress={() => router.push(`/counter/form?id=${c.id}`)}
                style={[
                  styles.reminderRow,
                  {
                    borderBottomColor: palette.border,
                    borderBottomWidth:
                      idx === activeReminders.length - 1 ? 0 : StyleSheet.hairlineWidth,
                  },
                ]}>
                <View style={styles.reminderLeft}>
                  <Text style={[styles.reminderName, { color: palette.text }]} numberOfLines={1}>
                    {c.name}
                  </Text>
                </View>
                <View style={styles.selectorRight}>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: c.reminderEnabled
                          ? `${palette.accent}18`
                          : palette.surfaceMuted,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: c.reminderEnabled ? palette.accent : palette.textMuted },
                      ]}>
                      {c.reminderEnabled
                        ? `${formatReminderTime(c.reminderTime, settings.timeFormat === '24h')}${c.secondaryReminderTime ? ` · ${formatReminderTime(c.secondaryReminderTime, settings.timeFormat === '24h')}` : ''}`
                        : t('off')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {Platform.OS === 'android' && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconBox, { backgroundColor: `${palette.accent}18` }]}>
                <Ionicons name="hardware-chip-outline" size={14} color={palette.accent} />
              </View>
              <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                HANDS-FREE
              </Text>
            </View>

            <View style={[styles.switchRow, { borderTopWidth: 0, paddingTop: 2 }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  {t('volume_button_label')}
                </Text>
                <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                  {t('volume_button_hint')}
                </Text>
              </View>
              <Switch
                value={settings.volumeButtonCounting}
                onValueChange={(val) =>
                  void updateSettings({ volumeButtonCounting: val })
                }
                trackColor={{ false: palette.border, true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  {t('proximity_counting_label')}
                </Text>
                <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                  {t('proximity_counting_hint')}
                </Text>
              </View>
              <Switch
                value={settings.proximityCounting}
                onValueChange={(val) =>
                  void updateSettings({ proximityCounting: val })
                }
                trackColor={{ false: palette.border, true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        )}

        {/* Backup & Data */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: `${palette.accent}18` }]}>
              <Ionicons name="shield-half-outline" size={14} color={palette.accent} />
            </View>
            <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
              {t('section_data')}
            </Text>
          </View>

          <Pressable
            onPress={() => setPickerModal('export')}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopWidth: 0, paddingTop: 4, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="share-outline" size={19} color={palette.accent} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('export_backup').split(' (')[0]}
              </Text>
            </View>
            <View style={styles.selectorRight}>
              <Text style={[styles.selectorValue, { color: palette.textSecondary }]}>
                JSON · CSV · PDF
              </Text>
              <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => void handleImport()}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="download-outline" size={19} color={palette.textSecondary} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('import_backup')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
          </Pressable>

          {Platform.OS !== 'web' && (
            <Pressable
              onPress={openSnapshotsSheet}
              style={({ pressed }) => [
                styles.selectorRow,
                { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
              ]}>
              <View style={styles.selectorLeft}>
                <Ionicons name="time-outline" size={19} color={palette.accent} />
                <Text style={[styles.selectorLabel, { color: palette.text }]}>
                  Restore Auto-Backup
                </Text>
              </View>
              <View style={styles.selectorRight}>
                <Text style={[styles.selectorValue, { color: palette.textSecondary }]}>
                  {settings.lastAutoBackupDate ?? '7-day'}
                </Text>
                <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
              </View>
            </Pressable>
          )}

          {Platform.OS !== 'web' && (
            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  {t('auto_backup_label')}
                </Text>
                <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                  {t('auto_backup_hint')}
                </Text>
              </View>
              <Switch
                value={settings.autoBackupEnabled}
                onValueChange={(val) => void updateSettings({ autoBackupEnabled: val })}
                trackColor={{ false: palette.border, true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}

          {Platform.OS !== 'web' && (
            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  {t('biometric_lock_label')}
                </Text>
              </View>
              <Switch
                value={settings.biometricLockEnabled}
                onValueChange={(val) => void handleToggleBiometricLock(val)}
                trackColor={{ false: palette.border, true: palette.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Streak Freeze Allowance
              </Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Forgiveness days before streak resets
              </Text>
            </View>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[0, 1, 2].map((days) => {
                const active = (settings.streakFreezeDays ?? 0) === days;
                return (
                  <Pressable
                    key={days}
                    onPress={() => void updateSettings({ streakFreezeDays: days })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {days === 0 ? 'Off' : `${days}d`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchLeft}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Backup Reminder
              </Text>
              <Text style={[styles.switchHint, { color: palette.textMuted }]} numberOfLines={1}>
                Prompt to export fresh backup
              </Text>
            </View>
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {[0, 7, 30].map((days) => {
                const active = (settings.backupReminderDays ?? 0) === days;
                return (
                  <Pressable
                    key={`br-${days}`}
                    onPress={() => void updateSettings({ backupReminderDays: days })}
                    style={[
                      styles.segmentedItem,
                      active && { backgroundColor: palette.accent },
                    ]}>
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {days === 0 ? 'Off' : `${days}d`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={() => setConfirmResetSettingsOpen(true)}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="refresh-circle-outline" size={19} color={palette.textSecondary} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                Reset Settings Only
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => setConfirmResetOpen(true)}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="trash-outline" size={19} color={palette.danger} />
              <Text style={[styles.selectorLabel, { color: palette.danger }]}>
                {t('reset_all_data')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={palette.danger} />
          </Pressable>
        </View>

        {/* Compact About & Privacy */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Pressable
            onPress={() => setPrivacyExpanded((v) => !v)}
            style={styles.compactAboutHeader}>
            <View style={styles.selectorLeft}>
              <Ionicons name="shield-checkmark" size={17} color={palette.success} />
              <Text style={[styles.compactAboutTitle, { color: palette.text }]}>
                {t('privacy_title')}
              </Text>
            </View>
            <View style={styles.selectorRight}>
              <View style={[styles.versionBadge, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.versionBadgeText, { color: palette.textSecondary }]}>
                  v{Constants.expoConfig?.version ?? '1.0.0'}
                </Text>
              </View>
              <Ionicons
                name={privacyExpanded ? 'chevron-up' : 'information-circle-outline'}
                size={17}
                color={palette.textMuted}
              />
            </View>
          </Pressable>

          {privacyExpanded ? (
            <Text style={[styles.compactAboutBody, { color: palette.textSecondary }]}>
              {t('privacy_body')}
            </Text>
          ) : null}

          <Pressable
            onPress={() => setGuideOpen(true)}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, paddingTop: 10, minHeight: 38, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="book-outline" size={18} color={palette.accent} />
              <Text style={[styles.selectorLabel, { color: palette.accent }]}>
                Japa Handbook, Rules & Panchang
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.accent} />
          </Pressable>

          <Pressable
            onPress={() => {
              void updateSettings({ countingCoachmarkSeen: false });
              Alert.alert(t('app_name'), 'Counting tips will display next time you open a counter.');
            }}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, paddingTop: 10, minHeight: 38, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="help-circle-outline" size={18} color={palette.textSecondary} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                Show Counting Screen Tips Again
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => {
              void updateSettings({ onboardingCompleted: false });
              router.replace('/onboarding');
            }}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, paddingTop: 10, minHeight: 38, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="albums-outline" size={18} color={palette.textSecondary} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('replay_onboarding')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
          </Pressable>
        </View>
      </ScrollView>

      <ConfirmModal
        visible={confirmResetSettingsOpen}
        title="Reset Preferences?"
        body="Restores app theme, audio, and schedule settings to defaults while keeping all your counters and history safe."
        confirmLabel={t('reset')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirmResetSettingsOpen(false)}
        onConfirm={() => {
          void (async () => {
            setConfirmResetSettingsOpen(false);
            await resetSettingsOnly();
            setMilestonesInput(useJapaStore.getState().settings.milestones.join(', '));
          })();
        }}
      />

      <ConfirmModal
        visible={confirmResetOpen}
        title={t('reset_all_data_title')}
        body={t('reset_all_data_body')}
        confirmLabel={t('reset')}
        cancelLabel={t('cancel')}
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          void (async () => {
            if (Platform.OS !== 'web' && settings.biometricLockEnabled) {
              const ok = await promptBiometricUnlock(t('biometric_reset_prompt'));
              if (!ok) {
                setConfirmResetOpen(false);
                return;
              }
            }
            setConfirmResetOpen(false);
            await resetAllData();
            Alert.alert(t('app_name'), t('data_reset_done'));
          })();
        }}
      />

      <JapaGuideModal visible={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Clean Picker Bottom Sheet (Language / Tap Sound / Completion Sound) */}
      <Modal
        visible={pickerModal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModal(null)}>
        <View style={styles.sheetBackdrop}>
          <Pressable
            accessibilityLabel={t('close')}
            style={styles.sheetDismissArea}
            onPress={() => setPickerModal(null)}
          />
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
                paddingBottom: Math.max(20, insets.bottom + 8),
              },
            ]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: palette.text }]}>
                {pickerModal === 'language'
                  ? t('language_label')
                  : pickerModal === 'tapSound'
                    ? t('tap_sound_label')
                    : pickerModal === 'completionSound'
                      ? t('completion_sound_label')
                      : pickerModal === 'restore'
                        ? 'Auto-Backup Snapshots'
                        : t('section_data')}
              </Text>
              <Pressable hitSlop={8} onPress={() => setPickerModal(null)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerList}>
              {pickerModal === 'restore' ? (
                autoSnapshots.length === 0 ? (
                  <Text style={[styles.hintText, { color: palette.textMuted, paddingVertical: 12 }]}>
                    No local auto-backup snapshots saved yet. Snapshots are created daily.
                  </Text>
                ) : (
                  autoSnapshots.map((snap) => (
                    <Pressable
                      key={snap.fileName}
                      onPress={() => void handleRestoreSnapshot(snap)}
                      style={({ pressed }) => [
                        styles.pickerItem,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: 'transparent',
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}>
                      <View style={styles.selectorLeft}>
                        <Ionicons name="archive-outline" size={19} color={palette.accent} />
                        <Text style={[styles.pickerItemText, { color: palette.text }]}>
                          {snap.date}
                        </Text>
                      </View>
                      <Text style={[styles.selectorValue, { color: palette.accent }]}>
                        Restore
                      </Text>
                    </Pressable>
                  ))
                )
              ) : pickerModal === 'export'
                ? (
                    [
                      {
                        id: 'json',
                        label: t('export_backup'),
                        icon: 'share-outline' as const,
                        action: handleExport,
                      },
                      {
                        id: 'csv',
                        label: t('export_csv'),
                        icon: 'document-text-outline' as const,
                        action: handleExportCsv,
                      },
                      {
                        id: 'pdf',
                        label: t('export_pdf'),
                        icon: 'print-outline' as const,
                        action: handleExportPdf,
                      },
                    ] as const
                  ).map((opt) => (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        setPickerModal(null);
                        void opt.action();
                      }}
                      style={({ pressed }) => [
                        styles.pickerItem,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: 'transparent',
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}>
                      <View style={styles.selectorLeft}>
                        <Ionicons name={opt.icon} size={20} color={palette.accent} />
                        <Text style={[styles.pickerItemText, { color: palette.text }]}>
                          {opt.label}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                    </Pressable>
                  ))
                : pickerModal === 'language'
                ? langOptions.map((opt) => {
                    const active = settings.language === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => {
                          void updateSettings({ language: opt.id });
                          setPickerModal(null);
                        }}
                        style={({ pressed }) => [
                          styles.pickerItem,
                          {
                            backgroundColor: active ? `${palette.accent}18` : palette.surfaceMuted,
                            borderColor: active ? palette.accent : 'transparent',
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.pickerItemText,
                            { color: active ? palette.accent : palette.text },
                          ]}>
                          {opt.label}
                        </Text>
                        {active ? (
                          <Ionicons name="checkmark-circle" size={20} color={palette.accent} />
                        ) : null}
                      </Pressable>
                    );
                  })
                : soundOptions.map((opt) => {
                    const currentSound =
                      pickerModal === 'tapSound' ? settings.tapSound : settings.completionSound;
                    const active = currentSound === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => {
                          if (pickerModal === 'tapSound') {
                            void updateSettings({ tapSound: opt.id });
                          } else {
                            void updateSettings({ completionSound: opt.id });
                          }
                          playSoundInstant(opt.id);
                          setPickerModal(null);
                        }}
                        style={({ pressed }) => [
                          styles.pickerItem,
                          {
                            backgroundColor: active ? `${palette.accent}18` : palette.surfaceMuted,
                            borderColor: active ? palette.accent : 'transparent',
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.pickerItemText,
                            { color: active ? palette.accent : palette.text },
                          ]}>
                          {opt.label}
                        </Text>
                        {active ? (
                          <Ionicons name="checkmark-circle" size={20} color={palette.accent} />
                        ) : null}
                      </Pressable>
                    );
                  })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    padding: 16,
    gap: 13,
    paddingBottom: 112,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  headerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 15,
    gap: 9,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  sectionIconBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 15,
    borderWidth: 1,
    gap: 3,
  },
  droneVolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  droneVolLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  droneVolTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  droneVolBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  droneVolText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  segmentedItem: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentedText: {
    fontSize: 13,
    fontWeight: '600',
  },
  beadStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  beadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    minHeight: 38,
    borderRadius: 19,
  },
  beadDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 12,
    paddingBottom: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
  },
  selectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  selectorLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  selectorRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  selectorValue: {
    fontSize: 13.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  swatch: {
    width: 31,
    height: 31,
    borderRadius: 15.5,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  saveSmallBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 13,
  },
  saveSmallBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 12,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
  },
  reminderLeft: {
    flex: 1,
    paddingRight: 8,
  },
  reminderName: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  compactAboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
  },
  compactAboutTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  compactAboutBody: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  versionBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  versionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  switchLeft: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  switchHint: {
    fontSize: 12,
    lineHeight: 16,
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    maxHeight: '72%',
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  pickerList: {
    gap: 8,
    paddingBottom: 6,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  pickerItemText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
