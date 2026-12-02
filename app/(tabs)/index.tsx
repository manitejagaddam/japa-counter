import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '@/components/ConfirmModal';
import { CounterCard } from '@/components/CounterCard';
import { getDailyQuote } from '@/constants/mantras';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import { Counter, DailyLog } from '@/types/japa';
import { deriveProgress } from '@/utils/counting';
import { calculateStreaks, daysBetweenLocalDates, getOfflinePanchangInfo } from '@/utils/date';
import { playSoundInstant, triggerMalaCompleteHaptic, triggerTapHaptic } from '@/utils/feedback';

export default function HomeScreen() {
  const palette = useThemePalette();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const counters = useJapaStore((s) => s.counters);
  const dailyLogs = useJapaStore((s) => s.dailyLogs);
  const todayDate = useJapaStore((s) => s.todayDate);
  const settings = useJapaStore((s) => s.settings);

  const tapCounter = useJapaStore((s) => s.tapCounter);
  const togglePinCounter = useJapaStore((s) => s.togglePinCounter);
  const toggleLockCounter = useJapaStore((s) => s.toggleLockCounter);
  const toggleHideCounter = useJapaStore((s) => s.toggleHideCounter);
  const duplicateCounter = useJapaStore((s) => s.duplicateCounter);
  const toggleArchiveCounter = useJapaStore((s) => s.toggleArchiveCounter);
  const deleteCounter = useJapaStore((s) => s.deleteCounter);
  const restoreDeletedCounter = useJapaStore((s) => s.restoreDeletedCounter);
  const reorderCounters = useJapaStore((s) => s.reorderCounters);
  const updateSettings = useJapaStore((s) => s.updateSettings);

  const [filter, setFilter] = useState<'active' | 'pinned' | 'archived'>('active');
  const [showHidden, setShowHidden] = useState(false);
  const [quoteDismissed, setQuoteDismissed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragAdjustYRef = useRef(0);
  const dragOrderRef = useRef<string[] | null>(null);
  const rowHeightsRef = useRef<Record<string, number>>({});
  const [pendingDelete, setPendingDelete] = useState<Counter | null>(null);
  const [menuCounter, setMenuCounter] = useState<Counter | null>(null);
  const [snackbar, setSnackbar] = useState<{
    text: string;
    counterId?: string;
    deleted?: { counter: Counter; logs: DailyLog[] };
  } | null>(null);
  const snackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSnackbar = (
    text: string,
    counterId?: string,
    deleted?: { counter: Counter; logs: DailyLog[] }
  ) => {
    setSnackbar({ text, counterId, deleted });
    if (snackTimerRef.current) clearTimeout(snackTimerRef.current);
    snackTimerRef.current = setTimeout(() => setSnackbar(null), deleted ? 5000 : 3500);
  };

  const todayCountByCounter = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of dailyLogs) {
      if (log.date === todayDate) {
        map.set(log.counterId, log.count);
      }
    }
    return map;
  }, [dailyLogs, todayDate]);

  const summary = useMemo(() => {
    let todayChants = 0;
    let todayMalas = 0;
    const activeDateTotals = new Map<string, number>();

    for (const log of dailyLogs) {
      if (log.date === todayDate) {
        todayChants += log.count;
        todayMalas += log.malasCompleted;
      }
      if (log.count > 0) {
        activeDateTotals.set(log.date, (activeDateTotals.get(log.date) ?? 0) + log.count);
      }
    }

    const { currentStreak } = calculateStreaks(Array.from(activeDateTotals.keys()), todayDate);
    return { todayChants, todayMalas, currentStreak };
  }, [dailyLogs, todayDate]);

  const hiddenCount = useMemo(() => counters.filter((c) => c.hidden).length, [counters]);
  const isGrid = (settings.homeViewMode ?? 'list') === 'grid';
  const sortBy = settings.homeSortBy ?? 'custom';

  const lastUsedCounter = useMemo(() => {
    if (!settings.lastUsedCounterId) return null;
    return (
      counters.find(
        (c) => c.id === settings.lastUsedCounterId && !c.archived && (!c.hidden || showHidden)
      ) ?? null
    );
  }, [counters, settings.lastUsedCounterId, showHidden]);

  const dailyQuote = useMemo(() => getDailyQuote(todayDate), [todayDate]);
  const panchangInfo = useMemo(() => getOfflinePanchangInfo(new Date()), []);
  const backupDue = useMemo(() => {
    const days = settings.backupReminderDays ?? 0;
    if (days <= 0 || counters.length === 0) return false;
    if (!settings.lastAutoBackupDate) return true;
    return daysBetweenLocalDates(settings.lastAutoBackupDate, todayDate) >= days;
  }, [settings.backupReminderDays, settings.lastAutoBackupDate, counters.length, todayDate]);

  const filteredCounters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = counters.filter((c) => {
      if (c.hidden && !showHidden) return false;
      if (filter === 'active' && c.archived) return false;
      if (filter === 'pinned' && (c.archived || !c.pinned)) return false;
      if (filter === 'archived' && !c.archived) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.mantraText.toLowerCase().includes(q) ||
        c.transliteration.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'last_used') {
      return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    if (sortBy === 'most_chanted') {
      return [...list].sort((a, b) => b.totalCount - a.totalCount);
    }
    return list;
  }, [counters, filter, searchQuery, showHidden, sortBy]);

  const cycleSort = () => {
    const order = ['custom', 'name', 'last_used', 'most_chanted'] as const;
    const next = order[(order.indexOf(sortBy) + 1) % order.length];
    void updateSettings({ homeSortBy: next });
  };

  const sortLabel =
    sortBy === 'name'
      ? 'A–Z'
      : sortBy === 'last_used'
        ? 'Recent'
        : sortBy === 'most_chanted'
          ? 'Top'
          : 'Order';

  const handleQuickTap = (item: Counter) => {
    const res = tapCounter(item.id, 1);
    if (!res || res.blocked) return;
    if (item.hapticsEnabled) {
      if (res.malaCompletedNow) triggerMalaCompleteHaptic();
      else triggerTapHaptic(settings.hapticIntensity);
    }
    if (res.malaCompletedNow && item.bellOnCompletion) {
      playSoundInstant(settings.completionSound === 'none' ? 'bell' : settings.completionSound);
    } else if (item.soundEnabled && settings.tapSound !== 'none') {
      playSoundInstant(settings.tapSound);
    }
  };

  const displayedCounters = useMemo(() => {
    if (!dragOrder) return filteredCounters;
    const byId = new Map(filteredCounters.map((c) => [c.id, c]));
    return dragOrder.map((id) => byId.get(id)).filter((c): c is Counter => Boolean(c));
  }, [filteredCounters, dragOrder]);

  const handleDragStart = (id: string) => {
    const ids = filteredCounters.map((c) => c.id);
    dragAdjustYRef.current = 0;
    dragOrderRef.current = ids;
    setDraggingId(id);
    setDragOrder(ids);
    setDragOffsetY(0);
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleDragUpdate = (id: string, translationY: number) => {
    const currentOrder = dragOrderRef.current;
    if (!currentOrder) return;
    let effectiveY = translationY - dragAdjustYRef.current;
    let idx = currentOrder.indexOf(id);
    if (idx === -1) return;

    const rowHeight = rowHeightsRef.current[id] || 96;
    const threshold = rowHeight * 0.55;
    let nextOrder = currentOrder;
    let swapped = false;

    while (effectiveY < -threshold && idx > 0) {
      if (!swapped) nextOrder = [...currentOrder];
      const temp = nextOrder[idx - 1];
      nextOrder[idx - 1] = nextOrder[idx];
      nextOrder[idx] = temp;
      const swappedHeight = rowHeightsRef.current[temp] || rowHeight;
      dragAdjustYRef.current -= swappedHeight;
      effectiveY += swappedHeight;
      idx -= 1;
      swapped = true;
    }

    while (effectiveY > threshold && idx < nextOrder.length - 1) {
      if (!swapped) nextOrder = [...currentOrder];
      const temp = nextOrder[idx + 1];
      nextOrder[idx + 1] = nextOrder[idx];
      nextOrder[idx] = temp;
      const swappedHeight = rowHeightsRef.current[temp] || rowHeight;
      dragAdjustYRef.current += swappedHeight;
      effectiveY -= swappedHeight;
      idx += 1;
      swapped = true;
    }

    if (swapped) {
      dragOrderRef.current = nextOrder;
      setDragOrder(nextOrder);
      if (Platform.OS !== 'web') {
        void Haptics.selectionAsync().catch(() => {});
      }
    }
    setDragOffsetY(effectiveY);
  };

  const handleDragEnd = () => {
    const finalOrder = dragOrderRef.current;
    dragOrderRef.current = null;
    dragAdjustYRef.current = 0;
    setDraggingId(null);
    setDragOrder(null);
    setDragOffsetY(0);
    if (finalOrder && finalOrder.length > 0) {
      void reorderCounters(finalOrder);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>{t('home_title')}</Text>
        <View
          style={[
            styles.headerStatusPill,
            { backgroundColor: `${palette.accent}16`, borderColor: `${palette.accent}35` },
          ]}>
          <View style={[styles.headerStatusDot, { backgroundColor: palette.accent }]} />
          <Text style={[styles.headerStatusText, { color: palette.accent }]}>
            {counters.filter((c) => !c.archived).length} {t('active')}
          </Text>
        </View>
      </View>

      {/* Summary Telemetry HUD */}
      <View
        style={[
          styles.summaryCard,
          {
            backgroundColor: palette.surface,
            borderColor: `${palette.accent}28`,
            shadowColor: palette.cardShadow,
          },
        ]}>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryValue, { color: palette.accent }]}>
            {summary.todayChants}
          </Text>
          <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
            {t('today_chants')}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryValue, { color: palette.text }]}>
            {summary.todayMalas}
          </Text>
          <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
            {t('today_malas')}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryValue, { color: summary.currentStreak > 0 ? palette.accent : palette.text }]}>
            {summary.currentStreak > 0 ? `🔥 ${summary.currentStreak}` : '0'}
          </Text>
          <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
            {t('current_streak')}
          </Text>
        </View>
      </View>

      {/* Search & Filter Row */}
      <View style={styles.controlsWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Ionicons name="search" size={18} color={palette.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('search')}
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterControlsRow}>
          <View
            style={[
              styles.filterTrack,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {(['active', 'pinned', 'archived'] as const).map((tab) => {
              const selected = filter === tab;
              const label = tab === 'pinned' ? t('pin') : t(tab);
              return (
                <Pressable
                  key={tab}
                  onPress={() => setFilter(tab)}
                  style={[
                    styles.filterPill,
                    selected && { backgroundColor: palette.accent },
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      { color: selected ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.filterRightActions}>
            <Pressable
              onPress={cycleSort}
              style={[
                styles.hiddenToggleBtn,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              <Ionicons name="swap-vertical-outline" size={14} color={palette.textSecondary} />
              <Text style={[styles.hiddenToggleText, { color: palette.textSecondary }]}>
                {sortLabel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Toggle Grid or List view"
              onPress={() => void updateSettings({ homeViewMode: isGrid ? 'list' : 'grid' })}
              style={[
                styles.hiddenToggleBtn,
                {
                  backgroundColor: isGrid ? `${palette.accent}1E` : palette.surfaceMuted,
                  borderColor: isGrid ? palette.accent : palette.border,
                },
              ]}>
              <Ionicons
                name={isGrid ? 'list-outline' : 'grid-outline'}
                size={15}
                color={isGrid ? palette.accent : palette.textSecondary}
              />
            </Pressable>
            {hiddenCount > 0 ? (
              <Pressable
                onPress={() => setShowHidden((v) => !v)}
                style={[
                  styles.hiddenToggleBtn,
                  {
                    backgroundColor: showHidden ? `${palette.accent}1E` : palette.surfaceMuted,
                    borderColor: showHidden ? palette.accent : palette.border,
                  },
                ]}>
                <Ionicons
                  name={showHidden ? 'eye-outline' : 'eye-off-outline'}
                  size={15}
                  color={showHidden ? palette.accent : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.hiddenToggleText,
                    { color: showHidden ? palette.accent : palette.textSecondary },
                  ]}>
                  {hiddenCount}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {/* Counters List / Empty State */}
      <FlatList
        key={isGrid ? 'grid' : 'list'}
        numColumns={isGrid ? 2 : 1}
        data={displayedCounters}
        keyExtractor={(item) => item.id}
        scrollEnabled={!draggingId}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android' && !draggingId}
        contentContainerStyle={[
          styles.listContent,
          isGrid && { paddingHorizontal: 11 },
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          !searchQuery && filter === 'active' ? (
            <View style={styles.listHeaderStack}>
              {lastUsedCounter ? (
                <Pressable
                  onPress={() => router.push(`/counter/${lastUsedCounter.id}`)}
                  style={[
                    styles.resumeBanner,
                    {
                      backgroundColor: `${lastUsedCounter.color || palette.accent}14`,
                      borderColor: `${lastUsedCounter.color || palette.accent}3A`,
                    },
                  ]}>
                  <View style={styles.resumeLeft}>
                    <Ionicons
                      name="play-circle"
                      size={20}
                      color={lastUsedCounter.color || palette.accent}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.resumeTitle, { color: palette.text }]} numberOfLines={1}>
                        Resume: {lastUsedCounter.name}
                      </Text>
                      <Text style={[styles.resumeSub, { color: palette.textSecondary }]}>
                        {(() => {
                          const p = deriveProgress(
                            lastUsedCounter.totalCount,
                            lastUsedCounter.beadsPerMala
                          );
                          return `${p.currentBead}/${p.beadsPerMala} • ${p.malasCompleted} ${t('malas_label')}`;
                        })()}
                      </Text>
                    </View>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={lastUsedCounter.color || palette.accent}
                  />
                </Pressable>
              ) : null}

              {backupDue ? (
                <Pressable
                  onPress={() => router.push('/(tabs)/settings')}
                  style={[
                    styles.resumeBanner,
                    { backgroundColor: `${palette.accent}14`, borderColor: `${palette.accent}44` },
                  ]}>
                  <View style={styles.resumeLeft}>
                    <Ionicons name="cloud-download-outline" size={18} color={palette.accent} />
                    <Text style={[styles.resumeSub, { color: palette.text }]} numberOfLines={1}>
                      Backup reminder: Export a fresh JSON/CSV snapshot in Settings
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={palette.accent} />
                </Pressable>
              ) : null}

              {!quoteDismissed ? (
                <View
                  style={[
                    styles.quoteBanner,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <View style={styles.quoteTopRow}>
                    <Text style={[styles.quoteSanskrit, { color: palette.accent }]} numberOfLines={1}>
                      {dailyQuote.sanskrit}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {settings.panchangRemindersEnabled || panchangInfo.specialEvent ? (
                        <View
                          style={[
                            styles.headerStatusPill,
                            {
                              backgroundColor: `${palette.accent}14`,
                              borderColor: `${palette.accent}35`,
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                            },
                          ]}>
                          <Text style={[styles.headerStatusText, { color: palette.accent, fontSize: 10.5 }]}>
                            {panchangInfo.moonEmoji} {panchangInfo.specialEvent ?? `${panchangInfo.paksha} ${panchangInfo.tithiName}`}
                          </Text>
                        </View>
                      ) : null}
                      <Pressable hitSlop={8} onPress={() => setQuoteDismissed(true)}>
                        <Ionicons name="close" size={14} color={palette.textMuted} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.quoteText, { color: palette.textSecondary }]}>
                    {dailyQuote.text}
                  </Text>
                  <Text style={[styles.quoteSource, { color: palette.textMuted }]}>
                    — {dailyQuote.source}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <View
              style={[
                styles.emptyCircle,
                { backgroundColor: `${palette.accent}18` },
              ]}>
              <Text style={styles.emptySymbol}>🪷</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {searchQuery
                ? t('no_search_results')
                : filter === 'archived'
                  ? t('no_archived_title')
                  : t('empty_title')}
            </Text>
            <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
              {searchQuery
                ? ''
                : filter === 'archived'
                  ? t('no_archived_subtitle')
                  : t('empty_subtitle')}
            </Text>
            {filter === 'active' && !searchQuery ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('create_first_counter')}
                onPress={() => router.push('/counter/form')}
                style={[styles.emptyBtn, { backgroundColor: palette.accent }]}>
                <Ionicons name="add" size={20} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>{t('create_first_counter')}</Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <CounterCard
            counter={item}
            compactGrid={isGrid}
            todayCount={todayCountByCounter.get(item.id) ?? 0}
            isDragging={!isGrid && draggingId === item.id}
            dragOffsetY={!isGrid && draggingId === item.id ? dragOffsetY : 0}
            onPress={() => router.push(`/counter/${item.id}`)}
            onQuickTap={() => handleQuickTap(item)}
            onEdit={() => router.push(`/counter/form?id=${item.id}`)}
            onTogglePin={() => void togglePinCounter(item.id)}
            onArchive={() => {
              const wasArchived = item.archived;
              void toggleArchiveCounter(item.id);
              showSnackbar(
                wasArchived ? t('counter_restored') : t('counter_archived'),
                item.id
              );
            }}
            onDelete={() => {
              if (item.locked) {
                Alert.alert(item.name, 'This counter is locked. Unlock it from the menu before deleting.');
                return;
              }
              setPendingDelete(item);
            }}
            onOpenMenu={() => setMenuCounter(item)}
            onDragStart={() => handleDragStart(item.id)}
            onDragUpdate={(dy) => handleDragUpdate(item.id, dy)}
            onDragEnd={handleDragEnd}
            onCardLayout={(h) => {
              rowHeightsRef.current[item.id] = h;
            }}
          />
        )}
      />

      {/* Snackbar with Undo */}
      {snackbar ? (
        <View
          style={[
            styles.snackbar,
            {
              backgroundColor: palette.text,
              shadowColor: palette.cardShadow,
              bottom: Math.max(92, insets.bottom + 86),
            },
          ]}>
          <Text style={[styles.snackText, { color: palette.background }]}>{snackbar.text}</Text>
          {snackbar.counterId || snackbar.deleted ? (
            <Pressable
              onPress={() => {
                if (snackbar.deleted) {
                  void restoreDeletedCounter(snackbar.deleted.counter, snackbar.deleted.logs);
                } else if (snackbar.counterId) {
                  void toggleArchiveCounter(snackbar.counterId);
                }
                setSnackbar(null);
              }}>
              <Text style={[styles.snackUndo, { color: palette.accent }]}>{t('undo')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Floating Add Button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('create_counter')}
        onPress={() => router.push('/counter/form')}
        style={[
          styles.fab,
          {
            backgroundColor: palette.accent,
            shadowColor: palette.cardShadow,
            bottom: Math.max(92, insets.bottom + 86),
          },
        ]}>
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Pressable>

      <ConfirmModal
        visible={pendingDelete !== null}
        title={t('delete_counter_title')}
        body={t('delete_counter_body', { name: pendingDelete?.name ?? '' })}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            const deletedLogs = dailyLogs.filter((l) => l.counterId === pendingDelete.id);
            const deletedCopy = { ...pendingDelete };
            void deleteCounter(pendingDelete.id);
            showSnackbar(t('counter_deleted'), undefined, {
              counter: deletedCopy,
              logs: deletedLogs,
            });
          }
          setPendingDelete(null);
        }}
      />

      {/* Counter Quick-Actions Sheet */}
      <Modal
        visible={menuCounter !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuCounter(null)}>
        <View style={styles.sheetBackdrop}>
          <Pressable
            accessibilityLabel={t('close')}
            style={styles.sheetDismissArea}
            onPress={() => setMenuCounter(null)}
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
              <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
                {menuCounter?.name ?? ''}
              </Text>
              <Pressable hitSlop={8} onPress={() => setMenuCounter(null)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target) router.push(`/counter/form?id=${target.id}`);
              }}
              style={[styles.sheetRowBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons name="create-outline" size={20} color={palette.text} />
              <Text style={[styles.sheetRowText, { color: palette.text }]}>{t('edit')}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target) void togglePinCounter(target.id);
              }}
              style={[styles.sheetRowBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons
                name={menuCounter?.pinned ? 'pin' : 'pin-outline'}
                size={20}
                color={palette.accent}
              />
              <Text style={[styles.sheetRowText, { color: palette.text }]}>
                {menuCounter?.pinned ? t('unpin') : t('pin')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target) {
                  void duplicateCounter(target.id);
                  showSnackbar('Counter duplicated');
                }
              }}
              style={[styles.sheetRowBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons name="copy-outline" size={20} color={palette.text} />
              <Text style={[styles.sheetRowText, { color: palette.text }]}>Duplicate Counter</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target) void toggleLockCounter(target.id);
              }}
              style={[styles.sheetRowBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons
                name={menuCounter?.locked ? 'lock-open-outline' : 'lock-closed-outline'}
                size={20}
                color={palette.accent}
              />
              <Text style={[styles.sheetRowText, { color: palette.text }]}>
                {menuCounter?.locked ? 'Unlock Counter' : 'Lock Counter (Prevent Edits)'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target) void toggleHideCounter(target.id);
              }}
              style={[styles.sheetRowBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons
                name={menuCounter?.hidden ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={palette.textSecondary}
              />
              <Text style={[styles.sheetRowText, { color: palette.text }]}>
                {menuCounter?.hidden ? 'Unhide Counter' : 'Hide Counter (Private)'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target) {
                  const wasArchived = target.archived;
                  void toggleArchiveCounter(target.id);
                  showSnackbar(
                    wasArchived ? t('counter_restored') : t('counter_archived'),
                    target.id
                  );
                }
              }}
              style={[styles.sheetRowBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Ionicons
                name={menuCounter?.archived ? 'arrow-undo-outline' : 'archive-outline'}
                size={20}
                color={palette.warning}
              />
              <Text style={[styles.sheetRowText, { color: palette.text }]}>
                {menuCounter?.archived ? t('unarchive') : t('archive')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const target = menuCounter;
                setMenuCounter(null);
                if (target?.locked) {
                  Alert.alert(target.name, 'This counter is locked. Unlock it first before deleting.');
                  return;
                }
                if (target) setPendingDelete(target);
              }}
              style={[styles.sheetRowBtn, { backgroundColor: `${palette.danger}18` }]}>
              <Ionicons name="trash-outline" size={20} color={palette.danger} />
              <Text style={[styles.sheetRowText, { color: palette.danger }]}>{t('delete')}</Text>
            </Pressable>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  headerStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginTop: 3,
  },
  summaryDivider: {
    width: 1,
    height: 28,
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 8,
  },
  filterControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  filterTrack: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    alignSelf: 'flex-start',
  },
  hiddenToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  hiddenToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  filterRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listHeaderStack: {
    gap: 8,
    marginBottom: 8,
  },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 8,
  },
  resumeLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  resumeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  resumeSub: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  quoteBanner: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 3,
  },
  quoteTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  quoteSanskrit: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  quoteText: {
    fontSize: 12,
    lineHeight: 17,
  },
  quoteSource: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 12,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 172,
    flexGrow: 1,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 56,
    gap: 10,
  },
  emptyCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptySymbol: {
    fontSize: 38,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  snackbar: {
    position: 'absolute',
    left: 16,
    right: 88,
    bottom: 24,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 5,
  },
  snackText: {
    fontSize: 14,
    fontWeight: '600',
  },
  snackUndo: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 12,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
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
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    paddingRight: 12,
  },
  sheetRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  sheetRowText: {
    fontSize: 15.5,
    fontWeight: '600',
  },
});
