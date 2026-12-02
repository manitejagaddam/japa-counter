import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CounterCard } from '@/components/CounterCard';
import {
  getLocalizedPreset,
  getPresetMeta,
  MANTRA_LIBRARY,
  MantraPreset,
} from '@/constants/mantras';
import {
  ACCENT_COLORS,
  BEAD_PRESETS,
  COLOR_BLIND_ACCENT_COLORS,
  COUNTER_ICONS,
  getScriptFontFamily,
} from '@/constants/themes';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import { Counter, CounterBackgroundStyle, LanguageCode } from '@/types/japa';
import { addLocalDays, estimateSolarTimes, formatLocalDate, formatReminderTime } from '@/utils/date';
import { announceCountSpeech } from '@/utils/feedback';

export default function CounterFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const palette = useThemePalette();
  const { t, language } = useTranslation();

  const existing = useJapaStore((s) => (id ? s.counters.find((c) => c.id === id) : undefined));
  const settings = useJapaStore((s) => s.settings);
  const createCounter = useJapaStore((s) => s.createCounter);
  const updateCounter = useJapaStore((s) => s.updateCounter);
  const toggleFavoritePreset = useJapaStore((s) => s.toggleFavoritePreset);
  const addCustomPreset = useJapaStore((s) => s.addCustomPreset);
  const deleteCustomPreset = useJapaStore((s) => s.deleteCustomPreset);

  const swatchPalette = settings.colorBlindSafe ? COLOR_BLIND_ACCENT_COLORS : ACCENT_COLORS;

  const isEditing = Boolean(existing);

  const [name, setName] = useState(existing?.name ?? '');
  const [mantraText, setMantraText] = useState(existing?.mantraText ?? '');
  const [transliteration, setTransliteration] = useState(existing?.transliteration ?? '');
  const [meaning, setMeaning] = useState(existing?.meaning ?? '');
  const [beadsPerMalaText, setBeadsPerMalaText] = useState(
    String(existing?.beadsPerMala ?? settings.defaultBeadsPerMala ?? 108)
  );
  const [totalCountText, setTotalCountText] = useState(String(existing?.totalCount ?? 0));
  const [dailyGoalText, setDailyGoalText] = useState(
    existing?.dailyGoalMalas ? String(existing.dailyGoalMalas) : ''
  );
  const [color, setColor] = useState(existing?.color ?? palette.accent);
  const [icon, setIcon] = useState(existing?.icon ?? 'om');
  const [hapticsEnabled, setHapticsEnabled] = useState(existing?.hapticsEnabled ?? true);
  const [soundEnabled, setSoundEnabled] = useState(existing?.soundEnabled ?? true);
  const [bellOnCompletion, setBellOnCompletion] = useState(existing?.bellOnCompletion ?? true);
  const [stepSizeText, setStepSizeText] = useState(
    String(existing?.stepSize ?? settings.defaultStepSize ?? 1)
  );
  const [pacingText, setPacingText] = useState(
    existing?.pacingIntervalSec ? String(existing.pacingIntervalSec) : ''
  );
  const [referenceAudioUri, setReferenceAudioUri] = useState<string | null>(
    existing?.referenceAudioUri ?? null
  );
  const [stopAtTarget, setStopAtTarget] = useState(existing?.stopAtTarget ?? false);
  const [pauseOnCompletion, setPauseOnCompletion] = useState(
    existing?.pauseOnCompletion ?? false
  );
  const [namavaliMode, setNamavaliMode] = useState(existing?.namavaliMode ?? false);
  const [category, setCategory] = useState(existing?.category ?? 'universal');
  const [locked, setLocked] = useState(existing?.locked ?? false);
  const [hidden, setHidden] = useState(existing?.hidden ?? false);
  const [sittingTargetText, setSittingTargetText] = useState(
    existing?.sittingTargetMalas ? String(existing.sittingTargetMalas) : ''
  );
  const [completionMessage, setCompletionMessage] = useState(existing?.completionMessage ?? '');
  const [autoCountEnabled, setAutoCountEnabled] = useState(existing?.autoCountEnabled ?? false);
  const [backgroundTint, setBackgroundTint] = useState<CounterBackgroundStyle>(
    existing?.backgroundTint ?? 'none'
  );
  const [sankalpaTargetText, setSankalpaTargetText] = useState(
    existing?.sankalpaTargetCount ? String(existing.sankalpaTargetCount) : ''
  );
  const [sankalpaEndDate, setSankalpaEndDate] = useState(existing?.sankalpaEndDate ?? '');
  const [weeklyGoalText, setWeeklyGoalText] = useState(
    existing?.weeklyGoalMalas ? String(existing.weeklyGoalMalas) : ''
  );
  const [monthlyGoalText, setMonthlyGoalText] = useState(
    existing?.monthlyGoalMalas ? String(existing.monthlyGoalMalas) : ''
  );
  const [anushthanDays, setAnushthanDays] = useState<number | null>(
    existing?.anushthanDays ?? null
  );
  const [anushthanStartDate, setAnushthanStartDate] = useState(
    existing?.anushthanStartDate ?? formatLocalDate()
  );
  const [dedicationText, setDedicationText] = useState(existing?.dedicationText ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const [reminderEnabled, setReminderEnabled] = useState(existing?.reminderEnabled ?? false);
  const [reminderTime, setReminderTime] = useState(existing?.reminderTime ?? '07:00');
  const [reminderWeekdays, setReminderWeekdays] = useState<number[]>(
    existing?.reminderWeekdays ?? [0, 1, 2, 3, 4, 5, 6]
  );
  const [secondaryReminderEnabled, setSecondaryReminderEnabled] = useState(
    Boolean(existing?.secondaryReminderTime)
  );
  const [secondaryReminderTime, setSecondaryReminderTime] = useState(
    existing?.secondaryReminderTime ?? '19:00'
  );
  const [reminderMessage, setReminderMessage] = useState(existing?.reminderMessage ?? '');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showSecondaryTimePicker, setShowSecondaryTimePicker] = useState(false);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryLang, setLibraryLang] = useState<LanguageCode>(language);
  const [libraryCategory, setLibraryCategory] = useState<'all' | 'mantra' | 'shloka' | 'namavali'>(
    'all'
  );
  const [libraryDeity, setLibraryDeity] = useState<string>('all');
  const [librarySearch, setLibrarySearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsedBeads = Math.max(1, parseInt(beadsPerMalaText, 10) || 108);
  const parsedTotal = Math.max(0, parseInt(totalCountText, 10) || 0);
  const parsedGoal = dailyGoalText.trim() ? Math.max(1, parseInt(dailyGoalText, 10) || 1) : null;
  const parsedStep = Math.max(1, parseInt(stepSizeText, 10) || 1);
  const parsedPacing = pacingText.trim() ? Math.max(1, parseInt(pacingText, 10) || 1) : null;
  const parsedSitting = sittingTargetText.trim()
    ? Math.max(1, parseInt(sittingTargetText, 10) || 1)
    : null;
  const parsedSankalpa = sankalpaTargetText.trim()
    ? Math.max(1, parseInt(sankalpaTargetText, 10) || 1)
    : null;
  const parsedWeeklyGoal = weeklyGoalText.trim()
    ? Math.max(1, parseInt(weeklyGoalText, 10) || 1)
    : null;
  const parsedMonthlyGoal = monthlyGoalText.trim()
    ? Math.max(1, parseInt(monthlyGoalText, 10) || 1)
    : null;

  const previewCounter: Counter = useMemo(
    () => ({
      id: existing?.id ?? 'preview',
      name: name || t('field_name_placeholder'),
      mantraText,
      transliteration,
      meaning,
      beadsPerMala: parsedBeads,
      totalCount: parsedTotal,
      dailyGoalMalas: parsedGoal,
      color,
      icon,
      pinned: existing?.pinned ?? false,
      archived: false,
      sortOrder: 0,
      createdAt: '',
      updatedAt: '',
      hapticsEnabled,
      soundEnabled,
      bellOnCompletion,
      stepSize: parsedStep,
      stopAtTarget,
      pauseOnCompletion,
      reminderEnabled,
      reminderTime,
      reminderWeekdays,
      secondaryReminderTime: secondaryReminderEnabled ? secondaryReminderTime : null,
      reminderMessage,
      notificationId: null,
      pacingIntervalSec: parsedPacing,
      referenceAudioUri,
      sankalpaTargetCount: parsedSankalpa,
      sankalpaEndDate: sankalpaEndDate.trim() || null,
      notes,
      namavaliMode,
      category,
      locked,
      hidden,
      sittingTargetMalas: parsedSitting,
      completionMessage: completionMessage.trim() || null,
      autoCountEnabled,
      backgroundTint,
      weeklyGoalMalas: parsedWeeklyGoal,
      monthlyGoalMalas: parsedMonthlyGoal,
      anushthanDays,
      anushthanStartDate: anushthanDays ? anushthanStartDate.trim() || formatLocalDate() : null,
      dedicationText: dedicationText.trim() || null,
    }),
    [
      existing?.id,
      existing?.pinned,
      name,
      mantraText,
      transliteration,
      meaning,
      parsedBeads,
      parsedTotal,
      parsedGoal,
      color,
      icon,
      hapticsEnabled,
      soundEnabled,
      bellOnCompletion,
      parsedStep,
      parsedPacing,
      referenceAudioUri,
      parsedSankalpa,
      sankalpaEndDate,
      parsedWeeklyGoal,
      parsedMonthlyGoal,
      anushthanDays,
      anushthanStartDate,
      dedicationText,
      notes,
      namavaliMode,
      category,
      locked,
      hidden,
      parsedSitting,
      completionMessage,
      autoCountEnabled,
      backgroundTint,
      stopAtTarget,
      pauseOnCompletion,
      reminderEnabled,
      reminderTime,
      reminderWeekdays,
      secondaryReminderEnabled,
      secondaryReminderTime,
      reminderMessage,
      t,
    ]
  );

  const pickReferenceAudio = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!res.canceled && res.assets && res.assets[0]) {
        setReferenceAudioUri(res.assets[0].uri);
      }
    } catch {
      // User cancelled or unsupported
    }
  };

  const splitMantraIntoLines = () => {
    const cleaned = mantraText
      .split(/[,;।\n]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .join('\n');
    if (cleaned) {
      setMantraText(cleaned);
    }
  };

  const handleShareMantra = async () => {
    const content = [name, mantraText, transliteration, meaning].filter(Boolean).join('\n\n');
    if (!content.trim()) return;
    try {
      await Share.share({ message: content, title: name || 'Mantra' });
    } catch {
      // Cancelled
    }
  };

  const handleSaveToLibrary = async () => {
    const title = name.trim();
    const script = mantraText.trim();
    if (!title || !script) {
      Alert.alert(t('app_name'), 'Enter both Name and Mantra Text first.');
      return;
    }
    await addCustomPreset({
      category: namavaliMode ? 'namavali' : 'mantra',
      deity: category,
      names: { en: title, hi: title, te: title },
      scripts: { en: script, hi: script, te: script },
      transliteration: transliteration.trim(),
      meanings: { en: meaning.trim(), hi: meaning.trim(), te: meaning.trim() },
      color,
      icon,
      defaultBeads: parsedBeads,
    });
    Alert.alert(t('app_name'), `Saved "${title}" to your Mantra Library.`);
  };

  const applyImportedText = () => {
    const raw = importText.trim();
    if (!raw) return;
    if (raw.includes('|')) {
      const [pName, pScript, pMean] = raw.split('|').map((s) => s.trim());
      if (pName && !name.trim()) setName(pName);
      if (pScript) setMantraText(pScript);
      if (pMean) setMeaning(pMean);
    } else {
      const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!name.trim() && lines.length > 1) {
        setName(lines[0].slice(0, 48));
        setMantraText(lines.join('\n'));
      } else {
        setMantraText(raw);
      }
    }
    setImportText('');
    setImportOpen(false);
  };

  const applyPreset = (preset: MantraPreset) => {
    const localized = getLocalizedPreset(preset, libraryLang);
    const meta = getPresetMeta(preset);
    setName(localized.name);
    setMantraText(localized.mantraText);
    setTransliteration(localized.transliteration);
    setMeaning(localized.meaning);
    setColor(preset.color);
    setIcon(preset.icon);
    setCategory(meta.deity);
    setBeadsPerMalaText(String(preset.defaultBeads));
    setNamavaliMode(preset.category === 'namavali');
    setLibraryOpen(false);
  };

  const combinedLibrary = useMemo(
    () => [...(settings.customPresets ?? []), ...MANTRA_LIBRARY],
    [settings.customPresets]
  );

  const filteredLibrary = useMemo(() => {
    const favSet = new Set(settings.favoritePresetIds ?? []);
    const byCat =
      libraryCategory === 'all'
        ? combinedLibrary
        : combinedLibrary.filter((item) => item.category === libraryCategory);

    const byDeity =
      libraryDeity === 'all'
        ? byCat
        : libraryDeity === 'favorites'
          ? byCat.filter((item) => favSet.has(item.id))
          : libraryDeity === 'custom'
            ? byCat.filter((item) => Boolean(item.isCustom))
            : byCat.filter((item) => getPresetMeta(item).deity === libraryDeity);

    const q = librarySearch.trim().toLowerCase();
    if (!q) return byDeity;
    return byDeity.filter(
      (item) =>
        Object.values(item.names).some((v) => v?.toLowerCase().includes(q)) ||
        Object.values(item.scripts).some((v) => v?.toLowerCase().includes(q)) ||
        item.transliteration.toLowerCase().includes(q)
    );
  }, [
    combinedLibrary,
    libraryCategory,
    libraryDeity,
    librarySearch,
    settings.favoritePresetIds,
  ]);

  const reminderDateObj = useMemo(() => {
    const [h, m] = reminderTime.split(':').map(Number);
    const d = new Date();
    d.setHours(Number.isFinite(h) ? h : 7, Number.isFinite(m) ? m : 0, 0, 0);
    return d;
  }, [reminderTime]);

  const handleSave = async () => {
    if (!name.trim()) {
      setErrorMsg(t('validation_name_required'));
      return;
    }
    const beadsRaw = parseInt(beadsPerMalaText, 10);
    if (Number.isNaN(beadsRaw) || beadsRaw < 1) {
      setErrorMsg(t('validation_beads_invalid'));
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      const payload = {
        name,
        mantraText,
        transliteration,
        meaning,
        beadsPerMala: beadsRaw,
        totalCount: parsedTotal,
        dailyGoalMalas: parsedGoal,
        color,
        icon,
        hapticsEnabled,
        soundEnabled,
        bellOnCompletion,
        stepSize: parsedStep,
        stopAtTarget,
        pauseOnCompletion,
        reminderEnabled,
        reminderTime,
        reminderWeekdays,
        secondaryReminderTime: secondaryReminderEnabled ? secondaryReminderTime : null,
        reminderMessage,
        pacingIntervalSec: parsedPacing,
        referenceAudioUri,
        sankalpaTargetCount: parsedSankalpa,
        sankalpaEndDate: sankalpaEndDate.trim() || null,
        notes,
        namavaliMode,
        category,
        locked,
        hidden,
        sittingTargetMalas: parsedSitting,
        completionMessage: completionMessage.trim() || null,
        autoCountEnabled,
        backgroundTint,
        weeklyGoalMalas: parsedWeeklyGoal,
        monthlyGoalMalas: parsedMonthlyGoal,
        anushthanDays,
        anushthanStartDate: anushthanDays ? anushthanStartDate.trim() || formatLocalDate() : null,
        dedicationText: dedicationText.trim() || null,
      };

      if (isEditing && existing) {
        await updateCounter(existing.id, payload);
      } else {
        await createCounter(payload);
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.background }]}
      edges={['top', 'bottom']}>
      <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.topBtn}>
          <Text
            style={[styles.topBtnText, { color: palette.textSecondary }]}
            maxFontSizeMultiplier={1.2}>
            {t('cancel')}
          </Text>
        </Pressable>
        <Text
          style={[styles.topTitle, { color: palette.text }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}>
          {isEditing ? t('edit_counter') : t('create_counter')}
        </Text>
        <Pressable
          disabled={saving || (isEditing && locked)}
          hitSlop={8}
          onPress={() => void handleSave()}
          style={[styles.saveBtn, { backgroundColor: color, opacity: isEditing && locked ? 0.45 : 1 }]}>
          <Text style={styles.saveBtnText} maxFontSizeMultiplier={1.2}>
            {t('save')}
          </Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          {/* Live Card Preview */}
          <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
            {t('live_preview')}
          </Text>
          <CounterCard counter={previewCounter} todayCount={0} previewMode />

          {/* Mantra Library Trigger */}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLibraryLang(language);
              setLibraryOpen(true);
            }}
            style={[
              styles.libraryBanner,
              { backgroundColor: `${color}16`, borderColor: `${color}45` },
            ]}>
            <View style={styles.libraryBannerText}>
              <Text style={[styles.libraryTitle, { color }]}>
                {t('choose_from_library')}
              </Text>
              <Text style={[styles.librarySub, { color: palette.textSecondary }]}>
                {t('library_subtitle')}
              </Text>
            </View>
            <Ionicons name="book-outline" size={22} color={color} />
          </Pressable>

          {/* Import Paste / Save to Library / Share Mantra Quick Row */}
          <View style={styles.formQuickActions}>
            <Pressable
              onPress={() => setImportOpen(true)}
              style={[styles.formQuickBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Ionicons name="clipboard-outline" size={15} color={color} />
              <Text style={[styles.formQuickBtnText, { color: palette.text }]}>Paste Text</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSaveToLibrary()}
              style={[styles.formQuickBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Ionicons name="bookmark-outline" size={15} color={color} />
              <Text style={[styles.formQuickBtnText, { color: palette.text }]}>Save Preset</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleShareMantra()}
              style={[styles.formQuickBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Ionicons name="share-social-outline" size={15} color={color} />
              <Text style={[styles.formQuickBtnText, { color: palette.text }]}>Share</Text>
            </Pressable>
          </View>

          {errorMsg ? (
            <View style={[styles.errorBox, { backgroundColor: `${palette.danger}1F` }]}>
              <Text style={[styles.errorText, { color: palette.danger }]}>{errorMsg}</Text>
            </View>
          ) : null}

          {isEditing && locked ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: `${palette.warning}1E`,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                },
              ]}>
              <Text style={[styles.errorText, { color: palette.warning, flex: 1 }]}>
                Counter locked against accidental edits
              </Text>
              <Pressable onPress={() => setLocked(false)}>
                <Text style={[styles.errorText, { color }]}>Unlock</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Core Fields */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_name')}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('field_name_placeholder')}
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_mantra_text')}
            </Text>
            <TextInput
              value={mantraText}
              onChangeText={setMantraText}
              placeholder={t('field_mantra_placeholder')}
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.input,
                styles.multiline,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_transliteration')}
            </Text>
            <TextInput
              value={transliteration}
              onChangeText={setTransliteration}
              placeholder={t('field_transliteration_placeholder')}
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.input,
                styles.multiline,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_meaning')}
            </Text>
            <TextInput
              value={meaning}
              onChangeText={setMeaning}
              placeholder={t('field_meaning_placeholder')}
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.input,
                styles.multiline,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />
          </View>

          {/* Beads per Mala & Starting Count */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_beads_per_mala')}
            </Text>
            <View style={styles.chipRow}>
              {BEAD_PRESETS.map((preset) => {
                const selected = parsedBeads === preset;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => setBeadsPerMalaText(String(preset))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? color : palette.surfaceMuted,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
              <TextInput
                value={beadsPerMalaText}
                onChangeText={setBeadsPerMalaText}
                keyboardType="number-pad"
                placeholder={t('custom_beads_placeholder')}
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.customBeadInput,
                  { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                ]}
              />
            </View>

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_starting_count')}
            </Text>
            <TextInput
              value={totalCountText}
              onChangeText={setTotalCountText}
              keyboardType="number-pad"
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />
            <Text style={[styles.hintText, { color: palette.textMuted }]}>
              {t('field_starting_count_hint')}
            </Text>

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_daily_goal')}
            </Text>
            <TextInput
              value={dailyGoalText}
              onChangeText={setDailyGoalText}
              keyboardType="number-pad"
              placeholder={t('field_daily_goal_placeholder')}
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <View style={styles.goalPairRow}>
              <View style={styles.goalPairCol}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Weekly Goal (Malas)
                </Text>
                <TextInput
                  value={weeklyGoalText}
                  onChangeText={setWeeklyGoalText}
                  keyboardType="number-pad"
                  placeholder="Optional"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                  ]}
                />
              </View>
              <View style={styles.goalPairCol}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Monthly Goal (Malas)
                </Text>
                <TextInput
                  value={monthlyGoalText}
                  onChangeText={setMonthlyGoalText}
                  keyboardType="number-pad"
                  placeholder="Optional"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Color & Icon */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_color')}
            </Text>
            <View style={styles.swatchRow}>
              {swatchPalette.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setColor(hex)}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: hex,
                      borderColor: color === hex ? palette.text : 'transparent',
                    },
                  ]}>
                  {color === hex ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
                </Pressable>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('field_icon')}
            </Text>
            <View style={styles.iconGrid}>
              {COUNTER_ICONS.map((opt) => {
                const selected = icon === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setIcon(opt.id)}
                    style={[
                      styles.iconChoice,
                      {
                        backgroundColor: selected ? `${color}22` : palette.surfaceMuted,
                        borderColor: selected ? color : 'transparent',
                      },
                    ]}>
                    <Text style={styles.iconSymbol}>{opt.symbol}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              Deity / Category Tag
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.libraryLangRow}>
              {[
                'universal',
                'shiva',
                'vishnu',
                'devi',
                'ganesha',
                'hanuman',
                'buddhist',
                'sikh',
                'custom',
              ].map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.libraryLangPill,
                      { backgroundColor: active ? color : palette.surfaceMuted },
                    ]}>
                    <Text
                      style={[
                        styles.libraryLangText,
                        { color: active ? '#FFFFFF' : palette.textSecondary, textTransform: 'capitalize' },
                      ]}>
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              Counting Pad Watermark
            </Text>
            <View style={styles.libraryLangRow}>
              {(['none', 'lotus', 'mandala', 'aura'] as const).map((bg) => {
                const active = backgroundTint === bg;
                return (
                  <Pressable
                    key={bg}
                    onPress={() => setBackgroundTint(bg)}
                    style={[
                      styles.libraryLangPill,
                      { flex: 1, backgroundColor: active ? color : palette.surfaceMuted },
                    ]}>
                    <Text
                      style={[
                        styles.libraryLangText,
                        { color: active ? '#FFFFFF' : palette.textSecondary, textTransform: 'capitalize' },
                      ]}>
                      {bg}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Per-Counter Settings */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              {t('section_counter_settings')}
            </Text>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('setting_haptics')}
              </Text>
              <Switch
                value={hapticsEnabled}
                onValueChange={setHapticsEnabled}
                trackColor={{ true: color }}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('setting_sound')}
              </Text>
              <Switch
                value={soundEnabled}
                onValueChange={setSoundEnabled}
                trackColor={{ true: color }}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('setting_bell_completion')}
              </Text>
              <Switch
                value={bellOnCompletion}
                onValueChange={setBellOnCompletion}
                trackColor={{ true: color }}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('setting_stop_at_target')}
              </Text>
              <Switch
                value={stopAtTarget}
                onValueChange={setStopAtTarget}
                trackColor={{ true: color }}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('setting_pause_completion')}
              </Text>
              <Switch
                value={pauseOnCompletion}
                onValueChange={setPauseOnCompletion}
                trackColor={{ true: color }}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('setting_step_size')}
              </Text>
              <TextInput
                value={stepSizeText}
                onChangeText={setStepSizeText}
                keyboardType="number-pad"
                style={[
                  styles.smallNumInput,
                  { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                ]}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('pacing_label')}
              </Text>
              <TextInput
                value={pacingText}
                onChangeText={setPacingText}
                keyboardType="number-pad"
                placeholder={t('pacing_placeholder')}
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.smallNumInput,
                  { width: 92, color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                ]}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.switchLabel, { color: palette.text, paddingRight: 0 }]}>
                  Auto-Count at Tempo Beat
                </Text>
                <Text style={[styles.hintText, { color: palette.textMuted }]}>
                  Automatically increments +1 every pacing interval
                </Text>
              </View>
              <Switch
                value={autoCountEnabled}
                onValueChange={setAutoCountEnabled}
                trackColor={{ true: color }}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                Set Target (Malas / Sitting)
              </Text>
              <TextInput
                value={sittingTargetText}
                onChangeText={setSittingTargetText}
                keyboardType="number-pad"
                placeholder="e.g. 3"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.smallNumInput,
                  { width: 78, color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                ]}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                Lock Counter (Prevent Edit/Reset)
              </Text>
              <Switch value={locked} onValueChange={setLocked} trackColor={{ true: color }} />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                Hide Counter (Private)
              </Text>
              <Switch value={hidden} onValueChange={setHidden} trackColor={{ true: color }} />
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('ref_audio_label')}
              </Text>
              <View style={styles.audioPickRow}>
                <Pressable
                  onPress={() => void pickReferenceAudio()}
                  style={[styles.timeChip, { backgroundColor: `${color}1F` }]}>
                  <Ionicons name="musical-notes-outline" size={16} color={color} />
                  <Text style={[styles.timeChipText, { color }]}>
                    {t('ref_audio_pick')}
                  </Text>
                </Pressable>
                {referenceAudioUri ? (
                  <Pressable onPress={() => setReferenceAudioUri(null)}>
                    <Ionicons name="trash-outline" size={18} color={palette.danger} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.switchLabel, { color: palette.text, paddingRight: 0 }]}>
                  {t('namavali_mode_label')}
                </Text>
                <Text style={[styles.hintText, { color: palette.textMuted }]}>
                  {t('namavali_hint')}
                </Text>
              </View>
              <Switch
                value={namavaliMode}
                onValueChange={setNamavaliMode}
                trackColor={{ true: color }}
              />
            </View>

            {namavaliMode ? (
              <View style={styles.namavaliHelperRow}>
                <Text style={[styles.hintText, { color: palette.textSecondary }]}>
                  {mantraText.split('\n').filter((l) => l.trim()).length} lines detected
                </Text>
                <Pressable
                  onPress={splitMantraIntoLines}
                  style={[
                    styles.timeChip,
                    { backgroundColor: `${color}1F` },
                  ]}>
                  <Ionicons name="list-outline" size={14} color={color} />
                  <Text style={[styles.timeChipText, { color }]}>
                    Split , / ; / । into lines
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Sankalpa & Notes */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              {t('sankalpa_section')}
            </Text>

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              Anushthan Mode (Day-by-Day Vow)
            </Text>
            <View style={styles.chipRow}>
              {[null, 11, 21, 40, 41, 108].map((days) => {
                const selected = anushthanDays === days;
                return (
                  <Pressable
                    key={String(days ?? 'off')}
                    onPress={() => {
                      setAnushthanDays(days);
                      if (days !== null) {
                        const start = anushthanStartDate.trim() || formatLocalDate();
                        setAnushthanStartDate(start);
                        setSankalpaEndDate(addLocalDays(start, days - 1));
                        if (!sankalpaTargetText.trim() && parsedGoal) {
                          setSankalpaTargetText(String(parsedGoal * parsedBeads * days));
                        }
                      }
                    }}
                    style={[
                      styles.chip,
                      { backgroundColor: selected ? color : palette.surfaceMuted },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {days === null ? 'Off' : `${days}d`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {anushthanDays !== null ? (
              <>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Anushthan Start Date (YYYY-MM-DD)
                </Text>
                <TextInput
                  value={anushthanStartDate}
                  onChangeText={(val) => {
                    setAnushthanStartDate(val);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
                      setSankalpaEndDate(addLocalDays(val.trim(), anushthanDays - 1));
                    }
                  }}
                  placeholder={formatLocalDate()}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                  ]}
                />
              </>
            ) : null}

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              Dedication / Intention
            </Text>
            <TextInput
              value={dedicationText}
              onChangeText={setDedicationText}
              placeholder="e.g. For peace, clarity, and family well-being"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('sankalpa_target')}
            </Text>
            <TextInput
              value={sankalpaTargetText}
              onChangeText={setSankalpaTargetText}
              keyboardType="number-pad"
              placeholder={t('sankalpa_target_placeholder')}
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('sankalpa_end_date')}
            </Text>
            <TextInput
              value={sankalpaEndDate}
              onChangeText={setSankalpaEndDate}
              placeholder="2026-12-31"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              Mala Completion Blessing
            </Text>
            <TextInput
              value={completionMessage}
              onChangeText={setCompletionMessage}
              placeholder="e.g. Om Shanti! Offered with devotion."
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t('notes_label')}
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={t('notes_placeholder')}
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.input,
                styles.multiline,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />
          </View>

          {/* Daily Reminder */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              {t('section_reminder')}
            </Text>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                {t('reminder_enable')}
              </Text>
              <Switch
                value={reminderEnabled}
                onValueChange={setReminderEnabled}
                trackColor={{ true: color }}
              />
            </View>

            {reminderEnabled ? (
              <>
                <View style={styles.switchRow}>
                  <Text style={[styles.switchLabel, { color: palette.text }]}>
                    {t('reminder_time')}
                  </Text>
                  <Pressable
                    onPress={() => setShowTimePicker((v) => !v)}
                    style={[styles.timeChip, { backgroundColor: `${color}1F` }]}>
                    <Ionicons name="time-outline" size={16} color={color} />
                    <Text style={[styles.timeChipText, { color }]}>
                      {formatReminderTime(reminderTime, settings.timeFormat === '24h')}
                    </Text>
                  </Pressable>
                </View>

                {showTimePicker && Platform.OS !== 'web' ? (
                  <DateTimePicker
                    value={reminderDateObj}
                    mode="time"
                    is24Hour={settings.timeFormat === '24h'}
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(_event, selectedDate) => {
                      if (Platform.OS !== 'ios') {
                        setShowTimePicker(false);
                      }
                      if (selectedDate) {
                        const hh = String(selectedDate.getHours()).padStart(2, '0');
                        const mm = String(selectedDate.getMinutes()).padStart(2, '0');
                        setReminderTime(`${hh}:${mm}`);
                      }
                    }}
                  />
                ) : null}

                {showTimePicker && Platform.OS === 'web' ? (
                  <TextInput
                    value={reminderTime}
                    onChangeText={setReminderTime}
                    placeholder="07:00"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.input,
                      { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                    ]}
                  />
                ) : null}

                {(() => {
                  const solar = estimateSolarTimes();
                  return (
                    <View style={styles.chipRow}>
                      {[
                        { lbl: `Brahma ${solar.brahmaMuhurta}`, time: solar.brahmaMuhurta },
                        { lbl: `Sunrise ${solar.sunrise}`, time: solar.sunrise },
                        { lbl: `Sunset ${solar.sunset}`, time: solar.sunset },
                      ].map((s) => (
                        <Pressable
                          key={s.lbl}
                          onPress={() => setReminderTime(s.time)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor:
                                reminderTime === s.time ? color : palette.surfaceMuted,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.chipText,
                              {
                                fontSize: 11.5,
                                color: reminderTime === s.time ? '#FFFFFF' : palette.textSecondary,
                              },
                            ]}>
                            {s.lbl}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  );
                })()}

                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Repeat Days
                </Text>
                <View style={styles.chipRow}>
                  {[
                    { idx: 0, lbl: 'S' },
                    { idx: 1, lbl: 'M' },
                    { idx: 2, lbl: 'T' },
                    { idx: 3, lbl: 'W' },
                    { idx: 4, lbl: 'T' },
                    { idx: 5, lbl: 'F' },
                    { idx: 6, lbl: 'S' },
                  ].map((d) => {
                    const active = reminderWeekdays.includes(d.idx);
                    return (
                      <Pressable
                        key={`wd-${d.idx}`}
                        onPress={() => {
                          setReminderWeekdays((prev) => {
                            if (prev.includes(d.idx)) {
                              const next = prev.filter((item) => item !== d.idx);
                              return next.length > 0 ? next : prev;
                            }
                            return [...prev, d.idx].sort((a, b) => a - b);
                          });
                        }}
                        style={[
                          styles.chip,
                          {
                            paddingHorizontal: 12,
                            backgroundColor: active ? color : palette.surfaceMuted,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? '#FFFFFF' : palette.textSecondary },
                          ]}>
                          {d.lbl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.switchRow}>
                  <Text style={[styles.switchLabel, { color: palette.text }]}>
                    Evening / Second Reminder
                  </Text>
                  <Switch
                    value={secondaryReminderEnabled}
                    onValueChange={setSecondaryReminderEnabled}
                    trackColor={{ true: color }}
                  />
                </View>

                {secondaryReminderEnabled ? (
                  <>
                    <View style={styles.switchRow}>
                      <Text style={[styles.switchLabel, { color: palette.text }]}>
                        Second Time
                      </Text>
                      <Pressable
                        onPress={() => setShowSecondaryTimePicker((v) => !v)}
                        style={[styles.timeChip, { backgroundColor: `${color}1F` }]}>
                        <Ionicons name="time-outline" size={16} color={color} />
                        <Text style={[styles.timeChipText, { color }]}>
                          {formatReminderTime(secondaryReminderTime, settings.timeFormat === '24h')}
                        </Text>
                      </Pressable>
                    </View>

                    {showSecondaryTimePicker && Platform.OS !== 'web' ? (
                      <DateTimePicker
                        value={(() => {
                          const [h, m] = secondaryReminderTime.split(':').map(Number);
                          const d = new Date();
                          d.setHours(Number.isFinite(h) ? h : 19, Number.isFinite(m) ? m : 0, 0, 0);
                          return d;
                        })()}
                        mode="time"
                        is24Hour={settings.timeFormat === '24h'}
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        onChange={(_event, selectedDate) => {
                          if (Platform.OS !== 'ios') {
                            setShowSecondaryTimePicker(false);
                          }
                          if (selectedDate) {
                            const hh = String(selectedDate.getHours()).padStart(2, '0');
                            const mm = String(selectedDate.getMinutes()).padStart(2, '0');
                            setSecondaryReminderTime(`${hh}:${mm}`);
                          }
                        }}
                      />
                    ) : null}

                    {showSecondaryTimePicker && Platform.OS === 'web' ? (
                      <TextInput
                        value={secondaryReminderTime}
                        onChangeText={setSecondaryReminderTime}
                        placeholder="19:00"
                        placeholderTextColor={palette.textMuted}
                        style={[
                          styles.input,
                          { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                        ]}
                      />
                    ) : null}
                  </>
                ) : null}

                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  {t('reminder_message')}
                </Text>
                <TextInput
                  value={reminderMessage}
                  onChangeText={setReminderMessage}
                  placeholder={t('reminder_message_placeholder')}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
                  ]}
                />
              </>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Mantra & Shloka Library Modal */}
      <Modal
        visible={libraryOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setLibraryOpen(false)}>
        <SafeAreaView
          style={[styles.safe, { backgroundColor: palette.background }]}
          edges={['top', 'bottom']}>
          <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
            <Text style={[styles.topTitle, { color: palette.text, flex: 1 }]} numberOfLines={1}>
              {t('choose_from_library')}
            </Text>
            <Pressable onPress={() => setLibraryOpen(false)} style={styles.topBtn}>
              <Ionicons name="close" size={24} color={palette.text} />
            </Pressable>
          </View>

          <View style={styles.libraryControls}>
            <View
              style={[
                styles.librarySearchBox,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Ionicons name="search" size={18} color={palette.textMuted} />
              <TextInput
                value={librarySearch}
                onChangeText={setLibrarySearch}
                placeholder={t('library_search_placeholder')}
                placeholderTextColor={palette.textMuted}
                style={[styles.librarySearchInput, { color: palette.text }]}
              />
              {librarySearch ? (
                <Pressable onPress={() => setLibrarySearch('')}>
                  <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <View
              style={[
                styles.libraryCatTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'mantra', label: 'Mantras' },
                  { id: 'shloka', label: 'Shlokas' },
                  { id: 'namavali', label: '108 Namavali' },
                ] as const
              ).map((cat) => {
                const active = libraryCategory === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setLibraryCategory(cat.id)}
                    style={[
                      styles.libraryCatBtn,
                      active && { backgroundColor: color },
                    ]}>
                    <Text
                      style={[
                        styles.libraryCatText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}
                      numberOfLines={1}>
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.libraryLangRow}>
              {(
                [
                  { id: 'all', label: 'All Deities' },
                  { id: 'favorites', label: '★ Favorites' },
                  { id: 'custom', label: 'My Presets' },
                  { id: 'shiva', label: 'Shiva' },
                  { id: 'vishnu', label: 'Vishnu' },
                  { id: 'devi', label: 'Devi' },
                  { id: 'ganesha', label: 'Ganesha' },
                  { id: 'hanuman', label: 'Hanuman' },
                  { id: 'buddhist', label: 'Buddhist' },
                  { id: 'sikh', label: 'Sikh' },
                  { id: 'universal', label: 'Universal' },
                ] as const
              ).map((opt) => {
                const active = libraryDeity === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setLibraryDeity(opt.id)}
                    style={[
                      styles.libraryLangPill,
                      { backgroundColor: active ? color : palette.surfaceMuted },
                    ]}>
                    <Text
                      style={[
                        styles.libraryLangText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.libraryLangRow}>
              {(
                [
                  { id: 'te', label: 'తెలుగు' },
                  { id: 'hi', label: 'हिन्दी' },
                  { id: 'ta', label: 'தமிழ்' },
                  { id: 'kn', label: 'ಕನ್ನಡ' },
                  { id: 'ml', label: 'മലയാളം' },
                  { id: 'bn', label: 'বাংলা' },
                  { id: 'gu', label: 'ગુજરાતી' },
                  { id: 'or', label: 'ଓଡ଼ିଆ' },
                  { id: 'en', label: 'English' },
                ] as { id: LanguageCode; label: string }[]
              ).map((opt) => {
                const active = libraryLang === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setLibraryLang(opt.id)}
                    style={[
                      styles.libraryLangPill,
                      { backgroundColor: active ? color : palette.surfaceMuted },
                    ]}>
                    <Text
                      style={[
                        styles.libraryLangText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView contentContainerStyle={styles.libraryList}>
            {filteredLibrary.map((item) => {
              const localized = getLocalizedPreset(item, libraryLang);
              const meta = getPresetMeta(item);
              const isFav = (settings.favoritePresetIds ?? []).includes(item.id);
              const isNamavali = item.category === 'namavali';
              const previewScript = isNamavali
                ? `${localized.mantraText.split('\n').slice(0, 3).join('\n')}\n… +105 names`
                : localized.mantraText;
              const catLabel =
                item.category === 'namavali'
                  ? '108 NAMAVALI'
                  : item.category === 'shloka'
                    ? 'SHLOKA'
                    : 'MANTRA';
              return (
                <View
                  key={item.id}
                  style={[
                    styles.libraryItem,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <View style={styles.libraryItemTop}>
                    <Pressable
                      onPress={() => applyPreset(item)}
                      style={styles.libraryItemTitleWrap}>
                      <Text style={[styles.libraryItemName, { color: item.color }]} numberOfLines={1}>
                        {localized.name}
                      </Text>
                      <View
                        style={[
                          styles.libraryCatBadge,
                          { backgroundColor: `${item.color}18`, borderColor: `${item.color}40` },
                        ]}>
                        <Text style={[styles.libraryCatBadgeText, { color: item.color }]}>
                          {catLabel}
                        </Text>
                      </View>
                    </Pressable>
                    <View style={styles.libraryItemActions}>
                      <Pressable
                        hitSlop={8}
                        accessibilityLabel={`Listen ${localized.name}`}
                        onPress={() =>
                          announceCountSpeech(
                            localized.transliteration ||
                              localized.mantraText.split('\n')[0] ||
                              localized.name
                          )
                        }>
                        <Ionicons name="volume-medium-outline" size={19} color={item.color} />
                      </Pressable>
                      <Pressable
                        hitSlop={8}
                        onPress={() => void toggleFavoritePreset(item.id)}>
                        <Ionicons
                          name={isFav ? 'star' : 'star-outline'}
                          size={20}
                          color={isFav ? '#E5A23C' : palette.textMuted}
                        />
                      </Pressable>
                      {item.isCustom ? (
                        <Pressable
                          hitSlop={8}
                          onPress={() => void deleteCustomPreset(item.id)}>
                          <Ionicons name="trash-outline" size={18} color={palette.danger} />
                        </Pressable>
                      ) : null}
                      <Pressable hitSlop={8} onPress={() => applyPreset(item)}>
                        <Ionicons name="add-circle-outline" size={22} color={item.color} />
                      </Pressable>
                    </View>
                  </View>
                  <Pressable onPress={() => applyPreset(item)} style={styles.libraryItemBodyBtn}>
                    <Text
                      style={[
                        styles.libraryItemMantra,
                        {
                          color: palette.text,
                          fontFamily: getScriptFontFamily(localized.mantraText, 'serif'),
                        },
                      ]}>
                      {previewScript}
                    </Text>
                    <Text style={[styles.libraryItemTranslit, { color: palette.textSecondary }]}>
                      {localized.transliteration}
                    </Text>
                    <Text style={[styles.libraryItemMeaning, { color: palette.textMuted }]}>
                      {localized.meaning}
                    </Text>
                    {meta.benefits || meta.bestTime ? (
                      <Text style={[styles.libraryItemMeta, { color: item.color }]}>
                        {[meta.benefits, meta.bestTime, meta.recommendedReps].filter(Boolean).join(' • ')}
                      </Text>
                    ) : null}
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Paste / Import Mantra Modal */}
      <Modal
        visible={importOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImportOpen(false)}>
        <View style={styles.importBackdrop}>
          <View
            style={[
              styles.importCard,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Import Mantra from Text</Text>
            <Text style={[styles.hintText, { color: palette.textSecondary }]}>
              {'Paste mantra text, or use "Name | Mantra | Meaning"'}
            </Text>
            <TextInput
              value={importText}
              onChangeText={setImportText}
              multiline
              placeholder="Om Namah Shivaya | ॐ नमः शिवाय | I bow to Shiva"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                styles.multiline,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.background },
              ]}
            />
            <View style={styles.formQuickActions}>
              <Pressable
                onPress={() => setImportOpen(false)}
                style={[styles.formQuickBtn, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}>
                <Text style={[styles.formQuickBtnText, { color: palette.text }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={applyImportedText}
                style={[styles.formQuickBtn, { backgroundColor: color, borderColor: color }]}>
                <Text style={[styles.formQuickBtnText, { color: '#FFFFFF' }]}>Apply</Text>
              </Pressable>
            </View>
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
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  topBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  topBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 16,
    minHeight: 38,
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 42,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  libraryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  libraryBannerText: {
    flex: 1,
    gap: 2,
  },
  libraryTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  librarySub: {
    fontSize: 12.5,
  },
  errorBox: {
    padding: 12,
    borderRadius: 14,
  },
  errorText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  sectionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  multiline: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  hintText: {
    fontSize: 12,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    alignItems: 'center',
  },
  chip: {
    width: '31.5%',
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  customBeadInput: {
    width: '31.5%',
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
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
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  iconChoice: {
    width: '22.8%',
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSymbol: {
    fontSize: 22,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 15,
    flex: 1,
    paddingRight: 12,
  },
  smallNumInput: {
    width: 68,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  timeChipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  audioPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  namavaliHelperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  libraryControls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  librarySearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  librarySearchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 6,
  },
  libraryLangRow: {
    flexDirection: 'row',
    gap: 8,
  },
  libraryCatTrack: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  libraryCatBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryCatText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  libraryItemTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  libraryCatBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  libraryCatBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  libraryLangPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  libraryLangText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  libraryList: {
    padding: 16,
    gap: 12,
  },
  libraryItem: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  libraryItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  libraryItemName: {
    fontSize: 16,
    fontWeight: '700',
  },
  libraryItemMantra: {
    fontFamily: Platform.select({
      ios: 'NotoSerifDevanagari_600SemiBold',
      android: 'NotoSerifDevanagari_600SemiBold',
      default: undefined,
    }),
    fontSize: 18,
    lineHeight: 26,
  },
  libraryItemTranslit: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  libraryItemMeaning: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  libraryItemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  libraryItemBodyBtn: {
    gap: 5,
  },
  libraryItemMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  formQuickActions: {
    flexDirection: 'row',
    gap: 8,
  },
  formQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 1,
  },
  formQuickBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  importBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  importCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  goalPairRow: {
    flexDirection: 'row',
    gap: 10,
  },
  goalPairCol: {
    flex: 1,
  },
});
