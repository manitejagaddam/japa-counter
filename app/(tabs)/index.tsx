import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '@/components/ConfirmModal';
import { CounterCard } from '@/components/CounterCard';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import { Counter } from '@/types/japa';
import { calculateStreaks } from '@/utils/date';

export default function HomeScreen() {
  const palette = useThemePalette();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const counters = useJapaStore((s) => s.counters);
  const dailyLogs = useJapaStore((s) => s.dailyLogs);
  const todayDate = useJapaStore((s) => s.todayDate);

  const togglePinCounter = useJapaStore((s) => s.togglePinCounter);
  const toggleArchiveCounter = useJapaStore((s) => s.toggleArchiveCounter);
  const deleteCounter = useJapaStore((s) => s.deleteCounter);
  const reorderCounters = useJapaStore((s) => s.reorderCounters);

  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [reorderMode, setReorderMode] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragAdjustYRef = useRef(0);
  const dragOrderRef = useRef<string[] | null>(null);
  const rowHeightsRef = useRef<Record<string, number>>({});
  const [pendingDelete, setPendingDelete] = useState<Counter | null>(null);
  const [menuCounter, setMenuCounter] = useState<Counter | null>(null);
  const [snackbar, setSnackbar] = useState<{ text: string; counterId?: string } | null>(null);
  const snackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSnackbar = (text: string, counterId?: string) => {
    setSnackbar({ text, counterId });
    if (snackTimerRef.current) clearTimeout(snackTimerRef.current);
    snackTimerRef.current = setTimeout(() => setSnackbar(null), 3500);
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

  const filteredCounters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return counters.filter((c) => {
      if (filter === 'active' && c.archived) return false;
      if (filter === 'archived' && !c.archived) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.mantraText.toLowerCase().includes(q) ||
        c.transliteration.toLowerCase().includes(q)
      );
    });
  }, [counters, filter, searchQuery]);

  const displayedCounters = useMemo(() => {
    if (!dragOrder) return filteredCounters;
    const byId = new Map(filteredCounters.map((c) => [c.id, c]));
    return dragOrder.map((id) => byId.get(id)).filter((c): c is Counter => Boolean(c));
  }, [filteredCounters, dragOrder]);

  const moveItem = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= filteredCounters.length) return;
    const ids = filteredCounters.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    void reorderCounters(ids);
  };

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reorder"
          onPress={() => setReorderMode((v) => !v)}
          style={[
            styles.reorderToggle,
            {
              backgroundColor: reorderMode ? palette.accent : palette.surfaceMuted,
            },
          ]}>
          <Ionicons
            name="swap-vertical"
            size={18}
            color={reorderMode ? '#FFFFFF' : palette.textSecondary}
          />
        </Pressable>
      </View>

      {/* Summary Strip */}
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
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
          <Text style={[styles.summaryValue, { color: palette.text }]}>
            {summary.currentStreak}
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

        <View style={styles.filterRow}>
          {(['active', 'archived'] as const).map((tab) => {
            const selected = filter === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setFilter(tab)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selected ? palette.accent : palette.surfaceMuted,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterText,
                    { color: selected ? '#FFFFFF' : palette.textSecondary },
                  ]}>
                  {t(tab)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {reorderMode ? (
        <View style={[styles.reorderBanner, { backgroundColor: `${palette.accent}14` }]}>
          <Ionicons name="reorder-three" size={18} color={palette.accent} />
          <Text style={[styles.reorderBannerText, { color: palette.accent }]}>
            {t('drag_reorder_hint')}
          </Text>
          <Pressable onPress={() => setReorderMode(false)}>
            <Text style={[styles.reorderDoneText, { color: palette.accent }]}>{t('done')}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Counters List / Empty State */}
      <FlatList
        data={displayedCounters}
        keyExtractor={(item) => item.id}
        scrollEnabled={!draggingId}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={styles.listContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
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
        renderItem={({ item, index }) => (
          <CounterCard
            counter={item}
            todayCount={todayCountByCounter.get(item.id) ?? 0}
            reorderMode={reorderMode}
            isFirst={index === 0}
            isLast={index === displayedCounters.length - 1}
            isDragging={draggingId === item.id}
            dragOffsetY={draggingId === item.id ? dragOffsetY : 0}
            onPress={() => router.push(`/counter/${item.id}`)}
            onLongPress={() => {
              setReorderMode(true);
              if (Platform.OS !== 'web') {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              }
            }}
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
            onDelete={() => setPendingDelete(item)}
            onOpenMenu={() => setMenuCounter(item)}
            onMoveUp={() => moveItem(index, -1)}
            onMoveDown={() => moveItem(index, 1)}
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
            { backgroundColor: palette.text, shadowColor: palette.cardShadow },
          ]}>
          <Text style={[styles.snackText, { color: palette.background }]}>{snackbar.text}</Text>
          {snackbar.counterId ? (
            <Pressable
              onPress={() => {
                if (snackbar.counterId) {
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
          { backgroundColor: palette.accent, shadowColor: palette.cardShadow },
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
            void deleteCounter(pendingDelete.id);
            showSnackbar(t('counter_deleted'));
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
        <Pressable style={styles.sheetBackdrop} onPress={() => setMenuCounter(null)}>
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
                paddingBottom: Math.max(20, insets.bottom + 8),
              },
            ]}
            onPress={() => {}}>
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
                if (target) setPendingDelete(target);
              }}
              style={[styles.sheetRowBtn, { backgroundColor: `${palette.danger}18` }]}>
              <Ionicons name="trash-outline" size={20} color={palette.danger} />
              <Text style={[styles.sheetRowText, { color: palette.danger }]}>{t('delete')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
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
    fontWeight: '700',
  },
  reorderToggle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11.5,
    marginTop: 2,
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  filterText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  reorderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
  },
  reorderBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  reorderDoneText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 100,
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
