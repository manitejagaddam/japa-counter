import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface MalaBeadsVisualProps {
  size: number;
  currentBead: number;
  beadsPerMala: number;
  color: string;
  inactiveColor: string;
  trackColor: string;
  children?: React.ReactNode;
}

/**
 * Renders a sacred 108-bead (or custom bead count, capped visually at 108 nodes)
 * circular mala with a Sumero/Guru bead at 12 o'clock and an illuminated active bead.
 */
export const MalaBeadsVisual = React.memo(function MalaBeadsVisual({
  size,
  currentBead,
  beadsPerMala,
  color,
  inactiveColor,
  trackColor,
  children,
}: MalaBeadsVisualProps) {
  const visualCount = Math.min(108, Math.max(9, beadsPerMala));
  const filledCount =
    beadsPerMala <= 108
      ? currentBead
      : Math.round((currentBead / beadsPerMala) * visualCount);

  const center = size / 2;
  const ringRadius = size * 0.43;
  const beadRadius = visualCount <= 27 ? 6.2 : visualCount <= 54 ? 4.4 : 2.9;

  const beads = useMemo(() => {
    const items: { idx: number; cx: number; cy: number }[] = [];
    for (let i = 0; i < visualCount; i++) {
      // Leave a gentle gap at top (-90 deg) for the Sumero/Guru bead
      const angleOffset = ((i + 1) / (visualCount + 1)) * 2 * Math.PI - Math.PI / 2;
      items.push({
        idx: i + 1,
        cx: center + ringRadius * Math.cos(angleOffset),
        cy: center + ringRadius * Math.sin(angleOffset),
      });
    }
    return items;
  }, [visualCount, center, ringRadius]);

  const guruY = center - ringRadius - 2;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Subtle mala thread */}
        <Circle
          cx={center}
          cy={center}
          r={ringRadius}
          stroke={trackColor}
          strokeWidth={1.25}
          fill="none"
        />

        {/* Sumero / Guru bead at 12 o'clock */}
        <Circle
          cx={center}
          cy={guruY}
          r={beadRadius + 2.8}
          fill={filledCount === 0 ? color : trackColor}
          stroke={color}
          strokeWidth={1.5}
        />

        {/* Individual Mala Beads */}
        {beads.map((b) => {
          const isCompleted = b.idx <= filledCount;
          const isCurrent = b.idx === filledCount;
          return (
            <Circle
              key={b.idx}
              cx={b.cx}
              cy={b.cy}
              r={isCurrent ? beadRadius + 1.8 : beadRadius}
              fill={isCompleted ? color : inactiveColor}
              opacity={isCurrent ? 1 : isCompleted ? 0.88 : 0.65}
            />
          );
        })}
      </Svg>
      {children ? <View style={styles.centerContent}>{children}</View> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
