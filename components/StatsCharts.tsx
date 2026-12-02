import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useThemePalette } from '@/hooks/useThemePalette';

export interface ChartBarPoint {
  label: string;
  value: number;
}

interface BarChartProps {
  data: ChartBarPoint[];
  accentColor: string;
}

export const BarChart = React.memo(function BarChart({ data, accentColor }: BarChartProps) {
  const palette = useThemePalette();
  const maxValue = Math.max(1, ...data.map((d) => d.value));
  const hasValues = data.some((d) => d.value > 0);
  const compact = data.length > 14;

  return (
    <View style={styles.barChartWrap}>
      <View style={[styles.barsRow, compact && styles.barsRowCompact]}>
        {data.map((item, idx) => {
          const ratio = item.value / maxValue;
          const heightPct = item.value > 0 ? Math.max(8, Math.round(ratio * 100)) : 3;
          const isPeak = hasValues && item.value === maxValue;
          const showLabel = !compact || idx % 5 === 0 || idx === data.length - 1;
          const showValue = !compact && item.value > 0;
          return (
            <View key={`${item.label}-${idx}`} style={styles.barCol}>
              <Text
                style={[
                  styles.barValue,
                  { color: isPeak ? accentColor : palette.textMuted, fontWeight: isPeak ? '800' : '600' },
                ]}
                numberOfLines={1}>
                {showValue ? item.value : ''}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${heightPct}%`,
                      backgroundColor: item.value > 0 ? accentColor : palette.surfaceMuted,
                      opacity: item.value > 0 ? (isPeak ? 1 : 0.72) : 1,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, { color: palette.textMuted }]} numberOfLines={1}>
                {showLabel ? item.label : ''}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});

export interface HeatmapCell {
  date: string;
  count: number;
}

interface CalendarHeatmapProps {
  cells: HeatmapCell[]; // Expects 91 days (13 columns x 7 rows)
  accentColor: string;
  lessLabel: string;
  moreLabel: string;
}

export const CalendarHeatmap = React.memo(function CalendarHeatmap({
  cells,
  accentColor,
  lessLabel,
  moreLabel,
}: CalendarHeatmapProps) {
  const palette = useThemePalette();
  const { width } = useWindowDimensions();
  const maxCount = Math.max(1, ...cells.map((c) => c.count));

  const cols = Math.ceil(cells.length / 7);
  const gap = 4;
  const availableCardWidth = Math.max(220, Math.min(360, width - 68));
  const cellSize = Math.max(11, Math.min(18, Math.floor((availableCardWidth - gap * (cols - 1)) / cols)));
  const svgWidth = cols * (cellSize + gap) - gap;
  const svgHeight = 7 * (cellSize + gap) - gap;

  const opacityFor = (count: number) => {
    if (count <= 0) return 0;
    const ratio = count / maxCount;
    if (ratio < 0.25) return 0.3;
    if (ratio < 0.55) return 0.55;
    if (ratio < 0.85) return 0.8;
    return 1;
  };

  return (
    <View style={styles.heatmapWrap}>
      <Svg width={svgWidth} height={svgHeight}>
        {cells.map((cell, index) => {
          const col = Math.floor(index / 7);
          const row = index % 7;
          const x = col * (cellSize + gap);
          const y = row * (cellSize + gap);
          const op = opacityFor(cell.count);
          return (
            <Rect
              key={cell.date}
              x={x}
              y={y}
              width={cellSize}
              height={cellSize}
              rx={4}
              fill={op === 0 ? palette.surfaceMuted : accentColor}
              opacity={op === 0 ? 1 : op}
            />
          );
        })}
      </Svg>

      <View style={styles.legendRow}>
        <Text style={[styles.legendText, { color: palette.textMuted }]}>{lessLabel}</Text>
        {[0, 0.3, 0.55, 0.8, 1].map((lvl, idx) => (
          <View
            key={idx}
            style={[
              styles.legendDot,
              {
                backgroundColor: lvl === 0 ? palette.surfaceMuted : accentColor,
                opacity: lvl === 0 ? 1 : lvl,
              },
            ]}
          />
        ))}
        <Text style={[styles.legendText, { color: palette.textMuted }]}>{moreLabel}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  barChartWrap: {
    paddingTop: 8,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 156,
    gap: 6,
  },
  barsRowCompact: {
    gap: 2,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barValue: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    marginBottom: 4,
    height: 14,
  },
  barTrack: {
    flex: 1,
    width: '72%',
    maxWidth: 26,
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 10.5,
    marginTop: 6,
  },
  heatmapWrap: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-end',
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11,
  },
});
