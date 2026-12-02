import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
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
import { ACCENT_COLORS } from '@/constants/themes';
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
  exportBackupToShareSheet,
  exportCsvLogsToShareSheet,
  exportPracticeReportPdfToShareSheet,
  pickAndParseBackup,
} from '@/utils/backup';
import {
  isBiometricOrPinAvailable,
  promptBiometricUnlock,
} from '@/utils/biometrics';
import { formatReminderTime } from '@/utils/date';
import {
  playSoundInstant,
  startDroneLoop,
  stopDroneLoop,
  triggerTapHaptic,
} from '@/utils/feedback';

export default function SettingsScreen() {
  const palette = useThemePalette();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const settings = useJapaStore((s) => s.settings);
  const counters = useJapaStore((s) => s.counters);
  const dailyLogs = useJapaStore((s) => s.dailyLogs);
  const updateSettings = useJapaStore((s) => s.updateSettings);
  const flushPendingWrites = useJapaStore((s) => s.flushPendingWrites);
  const importBackup = useJapaStore((s) => s.importBackup);
  const resetAllData = useJapaStore((s) => s.resetAllData);

  const [milestonesInput, setMilestonesInput] = useState(settings.milestones.join(', '));
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [pickerModal, setPickerModal] = useState<
    'language' | 'tapSound' | 'completionSound' | 'export' | null
  >(null);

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
      const shared = await exportBackupToShareSheet(counters, dailyLogs, settings);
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

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'light', label: t('theme_light') },
    { id: 'dark', label: t('theme_dark') },
    { id: 'amoled', label: t('theme_amoled') },
    { id: 'saffron', label: t('theme_saffron') },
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
        <Text style={[styles.headerTitle, { color: palette.text }]}>{t('settings_title')}</Text>

        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('section_appearance')}
          </Text>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('theme_label')}
          </Text>
          <View style={[styles.segmentedTrack, { backgroundColor: palette.surfaceMuted }]}>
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
            {t('accent_color_label')}
          </Text>
          <View style={styles.swatchRow}>
            {ACCENT_COLORS.map((hex) => (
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
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('section_feedback')}
          </Text>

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
          <View style={[styles.segmentedTrack, { backgroundColor: palette.surfaceMuted }]}>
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

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            {t('haptic_intensity_label')}
          </Text>
          <View style={[styles.segmentedTrack, { backgroundColor: palette.surfaceMuted }]}>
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

        {/* Daily Reminders Summary per Counter */}
        {activeReminders.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {t('section_reminder')}
            </Text>
            {activeReminders.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => router.push(`/counter/form?id=${c.id}`)}
                style={[styles.reminderRow, { borderBottomColor: palette.border }]}>
                <View style={styles.reminderLeft}>
                  <Text style={[styles.reminderName, { color: palette.text }]}>{c.name}</Text>
                  <Text style={[styles.reminderMeta, { color: palette.textMuted }]}>
                    {c.reminderEnabled
                      ? `${formatReminderTime(c.reminderTime)} • ${t('on')}`
                      : t('off')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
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
            <View style={[styles.switchRow, { borderTopWidth: 0, paddingTop: 0 }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  {t('volume_button_label')}
                </Text>
                <Text style={[styles.switchHint, { color: palette.textSecondary }]}>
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
                <Text style={[styles.switchHint, { color: palette.textSecondary }]}>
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
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('section_data')}
          </Text>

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
            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <View style={styles.switchLeft}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  {t('auto_backup_label')}
                </Text>
                <Text style={[styles.switchHint, { color: palette.textSecondary }]}>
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

        {/* About & Privacy */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {t('section_about')}
          </Text>
          <View style={styles.privacyHeader}>
            <Ionicons name="shield-checkmark" size={20} color={palette.success} />
            <Text style={[styles.privacyTitle, { color: palette.text }]}>
              {t('privacy_title')}
            </Text>
          </View>
          <Text style={[styles.privacyBody, { color: palette.textSecondary }]}>
            {t('privacy_body')}
          </Text>

          <Pressable
            onPress={() => {
              void updateSettings({ onboardingCompleted: false });
              router.replace('/onboarding');
            }}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderTopColor: palette.border, opacity: pressed ? 0.72 : 1 },
            ]}>
            <View style={styles.selectorLeft}>
              <Ionicons name="albums-outline" size={19} color={palette.textSecondary} />
              <Text style={[styles.selectorLabel, { color: palette.text }]}>
                {t('replay_onboarding')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
          </Pressable>

          <View style={[styles.selectorRow, { borderTopColor: palette.border }]}>
            <Text style={[styles.versionText, { color: palette.textMuted }]}>
              {t('version_label')}
            </Text>
            <Text style={[styles.versionText, { color: palette.textSecondary }]}>
              {Constants.expoConfig?.version ?? '1.0.0'}
            </Text>
          </View>
        </View>
      </ScrollView>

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
                      : t('section_data')}
              </Text>
              <Pressable hitSlop={8} onPress={() => setPickerModal(null)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerList}>
              {pickerModal === 'export'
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
    gap: 14,
    paddingBottom: 112,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 15,
    gap: 4,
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
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  reminderLeft: {
    flex: 1,
    gap: 2,
  },
  reminderName: {
    fontSize: 15,
    fontWeight: '600',
  },
  reminderMeta: {
    fontSize: 12.5,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 15,
  },
  actionBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  privacyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  privacyBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  versionText: {
    fontSize: 12,
    marginTop: 2,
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
