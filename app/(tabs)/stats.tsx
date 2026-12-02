import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart, CalendarHeatmap, ChartBarPoint, LineChart } from '@/components/StatsCharts';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';
import {
  addLocalDays,
  calculateStreaks,
  formatDuration,
  getLastNDays,
  getLocalHourBucket,
  getMonthPrefix,
  getWeekStartDate,
  parseLocalDate,
  TimeOfDayBucket,
} from '@/utils/date';
import { shareSnapshotCard } from '@/utils/shareCard';

type StatsPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';
type DateRangeFilter = '7d' | '30d' | '90d' | 'all';

export default function StatsScreen() {
  const palette = useThemePalette();
  const { t } = useTranslation();

  const counters = useJapaStore((s) => s.counters);
  const dailyLogs = useJapaStore((s) => s.dailyLogs);
  const sessionLogs = useJapaStore((s) => s.sessionLogs);
  const settings = useJapaStore((s) => s.settings);
  const todayDate = useJapaStore((s) => s.todayDate);
  const saveManualDailyLog = useJapaStore((s) => s.saveManualDailyLog);
  const deletePastDailyLog = useJapaStore((s) => s.deletePastDailyLog);

  const [selectedCounterId, setSelectedCounterId] = useState<string>('all');
  const [period, setPeriod] = useState<StatsPeriod>('daily');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareAId, setCompareAId] = useState<string | null>(null);
  const [compareBId, setCompareBId] = useState<string | null>(null);

  const [logEditorOpen, setLogEditorOpen] = useState(false);
  const [logEditCounterId, setLogEditCounterId] = useState<string>('');
  const [logEditDate, setLogEditDate] = useState(todayDate);
  const [logEditCount, setLogEditCount] = useState('108');
  const [logEditingExisting, setLogEditingExisting] = useState(false);
  const statsSnapshotRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const selectedCounter = useMemo(
    () => counters.find((c) => c.id === selectedCounterId) ?? null,
    [counters, selectedCounterId]
  );

  const accentColor = selectedCounter?.color ?? palette.accent;

  const filteredLogs = useMemo(() => {
    const byCounter =
      selectedCounterId === 'all'
        ? dailyLogs
        : dailyLogs.filter((l) => l.counterId === selectedCounterId);
    if (dateRange === 'all') return byCounter;
    const daysBack = dateRange === '7d' ? 6 : dateRange === '30d' ? 29 : 89;
    const cutoff = addLocalDays(todayDate, -daysBack);
    return byCounter.filter((l) => l.date >= cutoff);
  }, [dailyLogs, selectedCounterId, dateRange, todayDate]);

  const filteredSessions = useMemo(() => {
    const byCounter =
      selectedCounterId === 'all'
        ? sessionLogs
        : sessionLogs.filter((s) => s.counterId === selectedCounterId);
    if (dateRange === 'all') return byCounter;
    const daysBack = dateRange === '7d' ? 6 : dateRange === '30d' ? 29 : 89;
    const cutoff = addLocalDays(todayDate, -daysBack);
    return byCounter.filter((s) => s.date >= cutoff);
  }, [sessionLogs, selectedCounterId, dateRange, todayDate]);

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
      todayDate,
      settings.streakFreezeDays ?? 0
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

    const weekStart = getWeekStartDate(todayDate, settings.firstDayOfWeek ?? 1);
    const monthPrefix = getMonthPrefix(todayDate);
    let weekMalas = 0;
    let monthMalas = 0;
    let yearChants = 0;
    let yearMalas = 0;
    let yearActiveDays = 0;
    const currentYear = todayDate.slice(0, 4);

    aggregatedByDate.forEach((v, d) => {
      if (d >= weekStart && d <= todayDate) weekMalas += v.malas;
      if (d.startsWith(monthPrefix)) monthMalas += v.malas;
      if (d.startsWith(currentYear)) {
        yearChants += v.count;
        yearMalas += v.malas;
        if (v.count > 0) yearActiveDays += 1;
      }
    });

    const dailyGoalMalas =
      selectedCounterId === 'all'
        ? relevantCounters.reduce((sum, c) => sum + (c.dailyGoalMalas ?? 0), 0)
        : selectedCounter?.dailyGoalMalas ?? 0;
    const weeklyGoalMalas =
      selectedCounterId === 'all'
        ? relevantCounters.reduce((sum, c) => sum + (c.weeklyGoalMalas ?? 0), 0)
        : selectedCounter?.weeklyGoalMalas ?? 0;
    const monthlyGoalMalas =
      selectedCounterId === 'all'
        ? relevantCounters.reduce((sum, c) => sum + (c.monthlyGoalMalas ?? 0), 0)
        : selectedCounter?.monthlyGoalMalas ?? 0;

    const totalTimeSec = filteredSessions.reduce((sum, s) => sum + s.durationSec, 0);

    return {
      totalChants,
      totalMalas,
      currentStreak,
      bestStreak,
      avgPerDay,
      bestDay,
      todayMalas,
      weekMalas,
      monthMalas,
      yearChants,
      yearMalas,
      yearActiveDays,
      dailyGoalMalas,
      weeklyGoalMalas,
      monthlyGoalMalas,
      totalTimeSec,
    };
  }, [
    counters,
    selectedCounterId,
    selectedCounter,
    aggregatedByDate,
    todayDate,
    settings.streakFreezeDays,
    settings.firstDayOfWeek,
    filteredSessions,
  ]);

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
  const weekGoalPct =
    metrics.weeklyGoalMalas > 0
      ? Math.min(100, Math.round((metrics.weekMalas / metrics.weeklyGoalMalas) * 100))
      : 0;
  const monthGoalPct =
    metrics.monthlyGoalMalas > 0
      ? Math.min(100, Math.round((metrics.monthMalas / metrics.monthlyGoalMalas) * 100))
      : 0;

  const timeOfDayBreakdown = useMemo(() => {
    const counts: Record<TimeOfDayBucket, number> = {
      morning: 0,
      afternoon: 0,
      evening: 0,
      night: 0,
    };
    for (const ses of filteredSessions) {
      const bucket = getLocalHourBucket(ses.startedAt || ses.endedAt);
      counts[bucket] += ses.count;
    }
    const maxVal = Math.max(1, counts.morning, counts.afternoon, counts.evening, counts.night);
    return { counts, maxVal, total: filteredSessions.length };
  }, [filteredSessions]);

  const badges = useMemo(() => {
    return [
      { id: 'first_mala', label: 'First Mala', icon: 'sparkles', unlocked: metrics.totalMalas >= 1 },
      { id: 'streak_7', label: '7-Day Streak', icon: 'flame', unlocked: metrics.bestStreak >= 7 },
      { id: 'sadhaka_21', label: '21-Day Vow', icon: 'ribbon', unlocked: metrics.bestStreak >= 21 },
      { id: 'malas_108', label: '108 Malas', icon: 'trophy', unlocked: metrics.totalMalas >= 108 },
      { id: 'chants_10k', label: '10,800 Chants', icon: 'sunny', unlocked: metrics.totalChants >= 10800 },
      { id: 'lakhs_1', label: '1.08L Siddhi', icon: 'star', unlocked: metrics.totalChants >= 108000 },
    ] as const;
  }, [metrics.totalMalas, metrics.bestStreak, metrics.totalChants]);

  const anushthanCounters = useMemo(() => {
    const base =
      selectedCounterId === 'all'
        ? counters.filter((c) => c.anushthanDays && c.anushthanStartDate)
        : selectedCounter?.anushthanDays && selectedCounter.anushthanStartDate
          ? [selectedCounter]
          : [];
    return base;
  }, [counters, selectedCounterId, selectedCounter]);

  const counterNameMap = useMemo(
    () => new Map(counters.map((c) => [c.id, c])),
    [counters]
  );

  const compareFirst = counters.find((c) => c.id === compareAId) ?? counters[0] ?? null;
  const compareSecond =
    counters.find((c) => c.id === compareBId) ?? counters[1] ?? counters[0] ?? null;

  const getCompareMetrics = (counterId?: string) => {
    if (!counterId) return { chants: 0, malas: 0, today: 0, streak: 0 };
    const c = counterNameMap.get(counterId);
    if (!c) return { chants: 0, malas: 0, today: 0, streak: 0 };
    const logs = dailyLogs.filter((l) => l.counterId === c.id);
    const todayCount = logs.find((l) => l.date === todayDate)?.count ?? 0;
    const { currentStreak } = calculateStreaks(
      logs.filter((l) => l.count > 0).map((l) => l.date),
      todayDate,
      settings.streakFreezeDays ?? 0
    );
    return {
      chants: c.totalCount,
      malas: Math.floor(c.totalCount / Math.max(1, c.beadsPerMala)),
      today: todayCount,
      streak: currentStreak,
    };
  };

  const handleShareStats = async () => {
    const scopeName = selectedCounter ? selectedCounter.name : t('stats_all_counters');
    const summaryText = [
      `Japa Counter Stats — ${scopeName}`,
      `Total Chants: ${metrics.totalChants.toLocaleString()} (${metrics.totalMalas} malas)`,
      `Current Streak: ${metrics.currentStreak}d · Best Streak: ${metrics.bestStreak}d`,
      `Daily Average: ${metrics.avgPerDay} chants`,
      metrics.totalTimeSec > 0 ? `Meditation Time: ${formatDuration(metrics.totalTimeSec)}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await Share.share({ message: summaryText, title: 'Japa Stats Summary' });
    } catch {
      // Cancelled
    }
  };

  const openLogEditor = (dateStr?: string, existingCount?: number) => {
    const targetId =
      selectedCounterId !== 'all' ? selectedCounterId : counters[0]?.id ?? '';
    if (!targetId) return;
    setLogEditCounterId(targetId);
    setLogEditDate(dateStr ?? todayDate);
    setLogEditCount(String(existingCount ?? 108));
    setLogEditingExisting(Boolean(dateStr));
    setLogEditorOpen(true);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>{t('stats_title')}</Text>
          <View style={styles.dayStats}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share stats image card"
              onPress={() =>
                void shareSnapshotCard(
                  statsSnapshotRef,
                  'Japa Counter Stats',
                  `Total Chants: ${metrics.totalChants.toLocaleString()} (${metrics.totalMalas} malas) · Streak: ${metrics.currentStreak}d`
                )
              }
              style={[
                styles.shareStatsBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Ionicons name="image-outline" size={17} color={accentColor} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share stats summary"
              onPress={() => void handleShareStats()}
              style={[
                styles.shareStatsBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Ionicons name="share-social-outline" size={18} color={accentColor} />
              <Text style={[styles.shareStatsText, { color: accentColor }]}>Share</Text>
            </Pressable>
          </View>
        </View>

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

        {/* Date Range Filter */}
        <View style={styles.rangeFilterRow}>
          {(
            [
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'all', label: 'All Time' },
            ] as { id: DateRangeFilter; label: string }[]
          ).map((r) => {
            const active = dateRange === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => setDateRange(r.id)}
                style={[
                  styles.rangeChip,
                  {
                    backgroundColor: active ? `${accentColor}1C` : palette.surface,
                    borderColor: active ? accentColor : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.rangeChipText,
                    { color: active ? accentColor : palette.textSecondary },
                  ]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Daily / Weekly / Monthly Goal Progress */}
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

        {metrics.weeklyGoalMalas > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.goalHeader}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Weekly Goal</Text>
              <Text style={[styles.goalRatio, { color: accentColor }]}>
                {metrics.weekMalas} / {metrics.weeklyGoalMalas} {t('malas_label')} ({weekGoalPct}%)
              </Text>
            </View>
            <View style={[styles.goalTrack, { backgroundColor: palette.surfaceMuted }]}>
              <View
                style={[
                  styles.goalFill,
                  { width: `${weekGoalPct}%`, backgroundColor: accentColor },
                ]}
              />
            </View>
          </View>
        ) : null}

        {metrics.monthlyGoalMalas > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.goalHeader}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Monthly Goal</Text>
              <Text style={[styles.goalRatio, { color: accentColor }]}>
                {metrics.monthMalas} / {metrics.monthlyGoalMalas} {t('malas_label')} ({monthGoalPct}%)
              </Text>
            </View>
            <View style={[styles.goalTrack, { backgroundColor: palette.surfaceMuted }]}>
              <View
                style={[
                  styles.goalFill,
                  { width: `${monthGoalPct}%`, backgroundColor: accentColor },
                ]}
              />
            </View>
          </View>
        ) : null}

        {/* Anushthan Day-by-Day Checklist */}
        {anushthanCounters.map((ac) => {
          const totalDays = ac.anushthanDays ?? 11;
          const startDate = ac.anushthanStartDate ?? todayDate;
          const logMap = new Map(
            dailyLogs.filter((l) => l.counterId === ac.id).map((l) => [l.date, l.count])
          );
          const dayItems = Array.from({ length: totalDays }, (_, i) => {
            const dStr = addLocalDays(startDate, i);
            const count = logMap.get(dStr) ?? 0;
            return { day: i + 1, date: dStr, done: count > 0, isToday: dStr === todayDate };
          });
          const completedDays = dayItems.filter((item) => item.done).length;
          return (
            <View
              key={`anushthan-${ac.id}`}
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <View style={styles.goalHeader}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  Anushthan ({totalDays}d) • {ac.name}
                </Text>
                <Text style={[styles.goalRatio, { color: ac.color || accentColor }]}>
                  {completedDays}/{totalDays} days
                </Text>
              </View>
              <View style={styles.anushthanGrid}>
                {dayItems.map((item) => (
                  <View
                    key={item.date}
                    style={[
                      styles.anushthanCell,
                      {
                        backgroundColor: item.done
                          ? ac.color || accentColor
                          : palette.surfaceMuted,
                        borderColor: item.isToday ? ac.color || accentColor : 'transparent',
                        borderWidth: item.isToday ? 1.5 : 0,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.anushthanCellText,
                        { color: item.done ? '#FFFFFF' : palette.textSecondary },
                      ]}>
                      {item.day}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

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

        {/* KPI Grid (Shareable Image Snapshot Target) */}
        <View ref={statsSnapshotRef} collapsable={false} style={styles.kpiGrid}>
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
            {
              label: 'Time Spent',
              value: metrics.totalTimeSec > 0 ? formatDuration(metrics.totalTimeSec) : '00:00',
            },
            {
              label: `${todayDate.slice(0, 4)} Year`,
              value: `${metrics.yearMalas}m`,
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

        {/* Achievements / Badges */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.goalHeader}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Achievements</Text>
            <Text style={[styles.goalRatio, { color: accentColor }]}>
              {badges.filter((b) => b.unlocked).length}/{badges.length}
            </Text>
          </View>
          <View style={styles.badgesGrid}>
            {badges.map((b) => (
              <View
                key={b.id}
                style={[
                  styles.badgeChip,
                  {
                    backgroundColor: b.unlocked ? `${accentColor}1A` : palette.surfaceMuted,
                    borderColor: b.unlocked ? `${accentColor}55` : 'transparent',
                    opacity: b.unlocked ? 1 : 0.52,
                  },
                ]}>
                <Ionicons
                  name={b.icon}
                  size={15}
                  color={b.unlocked ? accentColor : palette.textMuted}
                />
                <Text
                  style={[
                    styles.badgeText,
                    { color: b.unlocked ? palette.text : palette.textMuted },
                  ]}>
                  {b.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Period Chart Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.chartHeaderRow}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Practice Trend</Text>
            <View
              style={[
                styles.chartModeTrack,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}>
              {(['bar', 'line'] as const).map((mode) => {
                const active = chartType === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setChartType(mode)}
                    style={[
                      styles.chartModeBtn,
                      active && { backgroundColor: accentColor },
                    ]}>
                    <Ionicons
                      name={mode === 'bar' ? 'bar-chart-outline' : 'analytics-outline'}
                      size={14}
                      color={active ? '#FFFFFF' : palette.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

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

          {chartType === 'bar' ? (
            <BarChart data={chartData} accentColor={accentColor} />
          ) : (
            <LineChart data={chartData} accentColor={accentColor} />
          )}
        </View>

        {/* Time-of-Day Breakdown & Yearly Summary */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.goalHeader}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Time of Day & Year</Text>
            <Text style={[styles.sankalpaMeta, { color: palette.textMuted }]}>
              {metrics.yearActiveDays} active days · {metrics.yearChants.toLocaleString()} chants in{' '}
              {todayDate.slice(0, 4)}
            </Text>
          </View>
          {timeOfDayBreakdown.total === 0 ? (
            <Text style={[styles.emptyHistory, { color: palette.textMuted }]}>
              Tap Finish inside any counting session to record time-of-day rhythm and journal notes.
            </Text>
          ) : (
            <View style={styles.todList}>
              {(
                [
                  { id: 'morning', label: 'Morning (4am–12pm)' },
                  { id: 'afternoon', label: 'Afternoon (12pm–5pm)' },
                  { id: 'evening', label: 'Evening (5pm–9pm)' },
                  { id: 'night', label: 'Night (9pm–4am)' },
                ] as { id: TimeOfDayBucket; label: string }[]
              ).map((slot) => {
                const val = timeOfDayBreakdown.counts[slot.id];
                const pct = Math.round((val / timeOfDayBreakdown.maxVal) * 100);
                return (
                  <View key={slot.id} style={styles.todRow}>
                    <Text style={[styles.todLabel, { color: palette.textSecondary }]}>
                      {slot.label}
                    </Text>
                    <View style={[styles.todTrack, { backgroundColor: palette.surfaceMuted }]}>
                      <View
                        style={[
                          styles.todFill,
                          { width: `${pct}%`, backgroundColor: accentColor },
                        ]}
                      />
                    </View>
                    <Text style={[styles.todCount, { color: palette.text }]}>{val}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Compare Two Counters */}
        {counters.length >= 2 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Pressable
              onPress={() => setCompareOpen((v) => !v)}
              style={styles.goalHeader}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Compare Counters</Text>
              <Ionicons
                name={compareOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={palette.textMuted}
              />
            </Pressable>
            {compareOpen && compareFirst && compareSecond ? (
              <View style={{ gap: 10 }}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillRow}>
                  {counters.map((c) => {
                    const selA = compareFirst.id === c.id;
                    return (
                      <Pressable
                        key={`cmpA-${c.id}`}
                        onPress={() => setCompareAId(c.id)}
                        style={[
                          styles.rangeChip,
                          {
                            backgroundColor: selA ? c.color : palette.surfaceMuted,
                            borderColor: selA ? c.color : palette.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.rangeChipText,
                            { color: selA ? '#FFFFFF' : palette.textSecondary },
                          ]}>
                          A: {c.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillRow}>
                  {counters.map((c) => {
                    const selB = compareSecond.id === c.id;
                    return (
                      <Pressable
                        key={`cmpB-${c.id}`}
                        onPress={() => setCompareBId(c.id)}
                        style={[
                          styles.rangeChip,
                          {
                            backgroundColor: selB ? c.color : palette.surfaceMuted,
                            borderColor: selB ? c.color : palette.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.rangeChipText,
                            { color: selB ? '#FFFFFF' : palette.textSecondary },
                          ]}>
                          B: {c.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {(() => {
                  const mA = getCompareMetrics(compareFirst.id);
                  const mB = getCompareMetrics(compareSecond.id);
                  return (
                    <View style={styles.compareRow}>
                      {[
                        { name: compareFirst.name, color: compareFirst.color, m: mA },
                        { name: compareSecond.name, color: compareSecond.color, m: mB },
                      ].map((col, idx) => (
                        <View
                          key={`col-${idx}`}
                          style={[
                            styles.compareCol,
                            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                          ]}>
                          <Text style={[styles.compareTitle, { color: col.color }]} numberOfLines={1}>
                            {col.name}
                          </Text>
                          <Text style={[styles.compareStat, { color: palette.text }]}>
                            {col.m.chants.toLocaleString()} chants
                          </Text>
                          <Text style={[styles.compareSub, { color: palette.textSecondary }]}>
                            {col.m.malas} malas · {col.m.today} today · {col.m.streak}d streak
                          </Text>
                        </View>
                      ))}
                    </View>
                  );
                })()}
              </View>
            ) : null}
          </View>
        ) : null}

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

        {/* Session History */}
        {filteredSessions.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Recent Sessions</Text>
            {filteredSessions.slice(0, 12).map((ses) => {
              const sesCounter = counterNameMap.get(ses.counterId);
              return (
                <View
                  key={ses.id}
                  style={[styles.sessionRow, { borderBottomColor: palette.border }]}>
                  <View style={styles.sessionMain}>
                    <Text style={[styles.dayDate, { color: palette.text }]}>
                      {ses.date} • {sesCounter?.name ?? 'Japa'}
                    </Text>
                    <Text style={[styles.dayMalas, { color: palette.textMuted }]}>
                      {formatDuration(ses.durationSec)}
                      {ses.mood ? ` · ${ses.mood}` : ''}
                      {ses.note ? ` · ${ses.note}` : ''}
                    </Text>
                  </View>
                  <View style={styles.dayStats}>
                    <Text style={[styles.dayCount, { color: sesCounter?.color ?? accentColor }]}>
                      +{ses.count}
                    </Text>
                    <Text style={[styles.dayMalas, { color: palette.textMuted }]}>
                      {ses.malasCompleted}m
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Past Days Log */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <View style={styles.goalHeader}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>{t('past_days_title')}</Text>
            {counters.length > 0 ? (
              <Pressable
                onPress={() => openLogEditor()}
                style={[styles.rangeChip, { backgroundColor: `${accentColor}1C`, borderColor: accentColor }]}>
                <Text style={[styles.rangeChipText, { color: accentColor }]}>+ Add Day</Text>
              </Pressable>
            ) : null}
          </View>
          {pastDaysList.length === 0 ? (
            <Text style={[styles.emptyHistory, { color: palette.textMuted }]}>
              {t('no_history_yet')}
            </Text>
          ) : (
            pastDaysList.map((entry) => (
              <Pressable
                key={entry.date}
                onPress={() => openLogEditor(entry.date, entry.count)}
                style={[styles.dayRow, { borderBottomColor: palette.border }]}>
                <Text style={[styles.dayDate, { color: palette.text }]}>{entry.date}</Text>
                <View style={styles.dayStats}>
                  <Text style={[styles.dayCount, { color: accentColor }]}>
                    {entry.count}
                  </Text>
                  <Text style={[styles.dayMalas, { color: palette.textMuted }]}>
                    {entry.malas} {entry.malas === 1 ? t('mala_label') : t('malas_label')}
                  </Text>
                  <Ionicons name="pencil" size={12} color={palette.textMuted} />
                </View>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>

      {/* Manual Past-Day Editor Modal */}
      <Modal
        visible={logEditorOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogEditorOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
            ]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              {logEditingExisting ? 'Edit Day Log' : 'Add Missed Day'}
            </Text>
            {selectedCounterId === 'all' && counters.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillRow}>
                {counters.map((c) => {
                  const sel = logEditCounterId === c.id;
                  return (
                    <Pressable
                      key={`edit-${c.id}`}
                      onPress={() => setLogEditCounterId(c.id)}
                      style={[
                        styles.rangeChip,
                        {
                          backgroundColor: sel ? c.color : palette.surfaceMuted,
                          borderColor: sel ? c.color : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.rangeChipText,
                          { color: sel ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
            <Text style={[styles.sankalpaMeta, { color: palette.textSecondary }]}>
              Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={logEditDate}
              onChangeText={setLogEditDate}
              placeholder={todayDate}
              placeholderTextColor={palette.textMuted}
              style={[
                styles.modalInput,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface },
              ]}
            />
            <Text style={[styles.sankalpaMeta, { color: palette.textSecondary }]}>
              Chant Count (0 removes entry)
            </Text>
            <TextInput
              value={logEditCount}
              onChangeText={setLogEditCount}
              keyboardType="number-pad"
              placeholder="108"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.modalInput,
                { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface },
              ]}
            />
            <View style={styles.modalBtns}>
              {logEditingExisting ? (
                <Pressable
                  onPress={() => {
                    void (async () => {
                      await deletePastDailyLog(logEditCounterId, logEditDate);
                      setLogEditorOpen(false);
                    })();
                  }}
                  style={[styles.modalBtn, { backgroundColor: `${palette.danger}1C` }]}>
                  <Text style={[styles.modalBtnText, { color: palette.danger }]}>Delete</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setLogEditorOpen(false)}
                style={[styles.modalBtn, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[styles.modalBtnText, { color: palette.textSecondary }]}>
                  {t('cancel')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const parsed = Math.max(0, parseInt(logEditCount, 10) || 0);
                  void (async () => {
                    await saveManualDailyLog(logEditCounterId, logEditDate, parsed);
                    setLogEditorOpen(false);
                  })();
                }}
                style={[styles.modalBtn, { backgroundColor: accentColor }]}>
                <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>{t('save')}</Text>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 2,
  },
  shareStatsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  shareStatsText: {
    fontSize: 13,
    fontWeight: '700',
  },
  rangeFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rangeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  rangeChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  anushthanGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  anushthanCell: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anushthanCellText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartModeTrack: {
    flexDirection: 'row',
    borderRadius: 11,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  chartModeBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  todList: {
    gap: 8,
  },
  todRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todLabel: {
    width: 132,
    fontSize: 12,
    fontWeight: '600',
  },
  todTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  todFill: {
    height: '100%',
    borderRadius: 4,
  },
  todCount: {
    width: 44,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  compareRow: {
    flexDirection: 'row',
    gap: 10,
  },
  compareCol: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  compareTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  compareStat: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  compareSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  sessionMain: {
    flex: 1,
    gap: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  modalBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
