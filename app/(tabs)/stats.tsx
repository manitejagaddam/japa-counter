import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart, CalendarHeatmap, ChartBarPoint } from '@/components/StatsCharts';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import { calculateStreaks, getLastNDays, parseLocalDate } from '@/utils/date';

type StatsPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export default function StatsScreen() {
  const palette = useThemePalette();
  const { t } = useTranslation();

  const counters = useJapaStore((s) => s.counters);
  const dailyLogs = useJapaStore((s) => s.dailyLogs);
  const todayDate = useJapaStore((s) => s.todayDate);

  const [selectedCounterId, setSelectedCounterId] = useState<string>('all');
  const [period, setPeriod] = useState<StatsPeriod>('daily');

  const selectedCounter = useMemo(
    () => counters.find((c) => c.id === selectedCounterId) ?? null,
    [counters, selectedCounterId]
  );

  const accentColor = selectedCounter?.color ?? palette.accent;

  const filteredLogs = useMemo(() => {
    if (selectedCounterId === 'all') return dailyLogs;
    return dailyLogs.filter((l) => l.counterId === selectedCounterId);
  }, [dailyLogs, selectedCounterId]);

  // Aggregate logs by local YYYY-MM-DD
  const aggregatedByDate = useMemo(() => {
    const map = new Map<string, { date: string; count: number; malas: number }>();
    for (const log of filteredLogs) {
      const prev = map.get(log.date);
      if (prev) {
        prev.count += log.count;
        prev.malas += log.malasCompleted;
      } else {
        map.set(log.date, {
          date: log.date,
          count: log.count,
          malas: log.malasCompleted,
        });
      }
    }
    return map;
  }, [filteredLogs]);

  const metrics = useMemo(() => {
    const relevantCounters =
      selectedCounterId === 'all'
        ? counters
        : counters.filter((c) => c.id === selectedCounterId);

    const totalChants = relevantCounters.reduce((sum, c) => sum + c.totalCount, 0);
    const totalMalas = relevantCounters.reduce(
      (sum, c) => sum + Math.floor(c.totalCount / Math.max(1, c.beadsPerMala)),
      0
    );

    const activeDays = Array.from(aggregatedByDate.values()).filter((d) => d.count > 0);
    const { currentStreak, bestStreak } = calculateStreaks(
      activeDays.map((d) => d.date),
      todayDate
    );

    const loggedSum = activeDays.reduce((s, d) => s + d.count, 0);
    const avgPerDay = activeDays.length > 0 ? Math.round(loggedSum / activeDays.length) : 0;

    let bestDay = { date: '-', count: 0 };
    for (const d of activeDays) {
      if (d.count > bestDay.count) {
        bestDay = { date: d.date, count: d.count };
      }
    }

    const todayEntry = aggregatedByDate.get(todayDate);
    const todayMalas = todayEntry?.malas ?? 0;

    const dailyGoalMalas =
      selectedCounterId === 'all'
        ? relevantCounters.reduce((sum, c) => sum + (c.dailyGoalMalas ?? 0), 0)
        : selectedCounter?.dailyGoalMalas ?? 0;

    return {
      totalChants,
      totalMalas,
      currentStreak,
      bestStreak,
      avgPerDay,
      bestDay,
      todayMalas,
      dailyGoalMalas,
    };
  }, [counters, selectedCounterId, selectedCounter, aggregatedByDate, todayDate]);

  const chartData = useMemo((): ChartBarPoint[] => {
    if (period === 'daily') {
      const days = getLastNDays(7, todayDate);
      return days.map((d) => {
        const dt = parseLocalDate(d);
        const label = dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3);
        return { label, value: aggregatedByDate.get(d)?.count ?? 0 };
      });
    }

    if (period === 'weekly') {
      const last56 = getLastNDays(56, todayDate);
      const weeks: ChartBarPoint[] = [];
      for (let w = 0; w < 8; w++) {
        const slice = last56.slice(w * 7, w * 7 + 7);
        const sum = slice.reduce((acc, d) => acc + (aggregatedByDate.get(d)?.count ?? 0), 0);
        const endLabel = slice[slice.length - 1]?.slice(5) ?? '';
        weeks.push({ label: endLabel, value: sum });
      }
      return weeks;
    }

    if (period === 'monthly') {
      const now = parseLocalDate(todayDate);
      const points: ChartBarPoint[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        let sum = 0;
        aggregatedByDate.forEach((v, k) => {
          if (k.startsWith(ym)) sum += v.count;
        });
        points.push({
          label: d.toLocaleDateString(undefined, { month: 'short' }),
          value: sum,
        });
      }
      return points;
    }

    // Yearly: last 12 months
    const now = parseLocalDate(todayDate);
    const points: ChartBarPoint[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let sum = 0;
      aggregatedByDate.forEach((v, k) => {
        if (k.startsWith(ym)) sum += v.count;
      });
      points.push({
        label: String(d.getMonth() + 1),
        value: sum,
      });
    }
    return points;
  }, [period, todayDate, aggregatedByDate]);

  const heatmapCells = useMemo(() => {
    const days = getLastNDays(91, todayDate);
    return days.map((date) => ({
      date,
      count: aggregatedByDate.get(date)?.count ?? 0,
    }));
  }, [todayDate, aggregatedByDate]);

  const pastDaysList = useMemo(() => {
    return Array.from(aggregatedByDate.values())
      .filter((d) => d.count > 0 || d.malas > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);
  }, [aggregatedByDate]);

  const goalPct =
    metrics.dailyGoalMalas > 0
      ? Math.min(100, Math.round((metrics.todayMalas / metrics.dailyGoalMalas) * 100))
      : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>{t('stats_title')}</Text>

        {/* Counter Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}>
          <Pressable
            onPress={() => setSelectedCounterId('all')}
            style={[
              styles.pill,
              {
                backgroundColor:
                  selectedCounterId === 'all' ? palette.accent : palette.surfaceMuted,
              },
            ]}>
            <Text
              style={[
                styles.pillText,
                { color: selectedCounterId === 'all' ? '#FFFFFF' : palette.textSecondary },
              ]}>
              {t('stats_all_counters')}
            </Text>
          </Pressable>
          {counters.map((c) => {
            const active = selectedCounterId === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedCounterId(c.id)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? c.color : palette.surfaceMuted,
                  },
                ]}>
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? '#FFFFFF' : palette.textSecondary },
                  ]}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Daily Goal Progress */}
        {metrics.dailyGoalMalas > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.goalHeader}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                {t('daily_goal_progress')}
              </Text>
              <Text style={[styles.goalRatio, { color: accentColor }]}>
                {metrics.todayMalas} / {metrics.dailyGoalMalas} {t('malas_label')} ({goalPct}%)
              </Text>
            </View>
            <View style={[styles.goalTrack, { backgroundColor: palette.surfaceMuted }]}>
              <View
                style={[
                  styles.goalFill,
                  { width: `${goalPct}%`, backgroundColor: accentColor },
                ]}
              />
            </View>
          </View>
        ) : null}

        {/* Sankalpa Vow Progress */}
        {(() => {
          const sankalpaTargets =
            selectedCounterId === 'all'
              ? counters.filter((c) => c.sankalpaTargetCount && c.sankalpaTargetCount > 0)
              : selectedCounter?.sankalpaTargetCount
                ? [selectedCounter]
                : [];
          return sankalpaTargets.map((sc) => {
            const target = sc.sankalpaTargetCount ?? 1;
            const pct = Math.min(100, Math.round((sc.totalCount / target) * 100));
            const remaining = Math.max(0, target - sc.totalCount);
            let daysLeft: number | null = null;
            if (sc.sankalpaEndDate && /^\d{4}-\d{2}-\d{2}$/.test(sc.sankalpaEndDate)) {
              const endMs = parseLocalDate(sc.sankalpaEndDate).getTime();
              const todayMs = parseLocalDate(todayDate).getTime();
              daysLeft = Math.max(1, Math.ceil((endMs - todayMs) / 86400000) + 1);
            }
            const pace = daysLeft ? Math.ceil(remaining / daysLeft) : null;
            return (
              <View
                key={`sankalpa-${sc.id}`}
                style={[
                  styles.card,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <View style={styles.goalHeader}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>
                    {t('sankalpa_progress')} • {sc.name}
                  </Text>
                  <Text style={[styles.goalRatio, { color: sc.color || accentColor }]}>
                    {sc.totalCount} / {target} ({pct}%)
                  </Text>
                </View>
                <View style={[styles.goalTrack, { backgroundColor: palette.surfaceMuted }]}>
                  <View
                    style={[
                      styles.goalFill,
                      { width: `${pct}%`, backgroundColor: sc.color || accentColor },
                    ]}
                  />
                </View>
                <View style={styles.sankalpaMetaRow}>
                  <Text style={[styles.sankalpaMeta, { color: palette.textMuted }]}>
                    {t('sankalpa_remaining', { count: remaining })}
                  </Text>
                  {daysLeft !== null ? (
                    <Text style={[styles.sankalpaMeta, { color: palette.textMuted }]}>
                      {t('sankalpa_days_left', { days: daysLeft })}
                      {pace !== null ? ` • ${t('sankalpa_pace_needed', { pace })}` : ''}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          });
        })()}

        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          {[
            { label: t('total_chants'), value: String(metrics.totalChants), accent: true },
            { label: t('total_malas'), value: String(metrics.totalMalas) },
            { label: t('current_streak'), value: String(metrics.currentStreak) },
            { label: t('best_streak'), value: String(metrics.bestStreak) },
            { label: t('avg_per_day'), value: String(metrics.avgPerDay) },
            {
              label: t('best_day'),
              value: metrics.bestDay.count > 0 ? `${metrics.bestDay.count}` : '-',
            },
          ].map((item, idx) => (
            <View
              key={idx}
              style={[
                styles.kpiCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text
                style={[
                  styles.kpiVal,
                  { color: item.accent ? accentColor : palette.text },
                ]}>
                {item.value}
              </Text>
              <Text style={[styles.kpiLbl, { color: palette.textMuted }]}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* Period Chart Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View
            style={[
              styles.periodTrack,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => {
              const active = period === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => setPeriod(p)}
                  style={[
                    styles.periodBtn,
                    active && { backgroundColor: accentColor },
                  ]}>
                  <Text
                    style={[
                      styles.periodText,
                      { color: active ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {t(`period_${p}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <BarChart data={chartData} accentColor={accentColor} />
        </View>

        {/* 90-Day Heatmap */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>{t('heatmap_title')}</Text>
          <CalendarHeatmap
            cells={heatmapCells}
            accentColor={accentColor}
            lessLabel={t('heatmap_less')}
            moreLabel={t('heatmap_more')}
          />
        </View>

        {/* Past Days Log */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>{t('past_days_title')}</Text>
          {pastDaysList.length === 0 ? (
            <Text style={[styles.emptyHistory, { color: palette.textMuted }]}>
              {t('no_history_yet')}
            </Text>
          ) : (
            pastDaysList.map((entry) => (
              <View
                key={entry.date}
                style={[styles.dayRow, { borderBottomColor: palette.border }]}>
                <Text style={[styles.dayDate, { color: palette.text }]}>{entry.date}</Text>
                <View style={styles.dayStats}>
                  <Text style={[styles.dayCount, { color: accentColor }]}>
                    {entry.count}
                  </Text>
                  <Text style={[styles.dayMalas, { color: palette.textMuted }]}>
                    {entry.malas} {entry.malas === 1 ? t('mala_label') : t('malas_label')}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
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
  pillRow: {
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 16,
  },
  pillText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalRatio: {
    fontSize: 13,
    fontWeight: '700',
  },
  goalTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 5,
  },
  sankalpaMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  sankalpaMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '31.4%',
    minWidth: 98,
    minHeight: 76,
    flexGrow: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  kpiVal: {
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiLbl: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  periodTrack: {
    flexDirection: 'row',
    borderRadius: 15,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
  },
  periodText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyHistory: {
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 8,
  },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayDate: {
    fontSize: 14.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dayStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayCount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dayMalas: {
    fontSize: 12.5,
  },
});
