import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { BeadStyle } from '@/types/japa';

interface MalaBeadsVisualProps {
  size: number;
  currentBead: number;
  beadsPerMala: number;
  color: string;
  inactiveColor: string;
  trackColor: string;
  beadStyle?: BeadStyle;
  children?: React.ReactNode;
}

const BEAD_PALETTES: Record<
  Exclude<BeadStyle, 'classic'>,
  { active: string; inactive: string; rim: string }
> = {
  rudraksha: { active: '#7C3E22', inactive: '#B9927C', rim: '#421D0E' },
  tulsi: { active: '#B67B43', inactive: '#E2C9AA', rim: '#7C4E22' },
  sphatik: { active: '#88C8DC', inactive: '#DDEFF5', rim: '#5B9EB5' },
  lotus: { active: '#5B463B', inactive: '#B4A296', rim: '#33251E' },
};

/**
 * Renders a sacred 108-bead (or custom bead count, capped visually at 108 nodes)
 * circular mala with a Sumero/Guru bead at 12 o'clock and material styling.
 */
export const MalaBeadsVisual = React.memo(function MalaBeadsVisual({
  size,
  currentBead,
  beadsPerMala,
  color,
  inactiveColor,
  trackColor,
  beadStyle = 'classic',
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
  const mat = beadStyle === 'classic' ? null : BEAD_PALETTES[beadStyle];
  const activeFill = mat ? mat.active : color;
  const idleFill = mat ? mat.inactive : inactiveColor;
  const rimColor = mat ? mat.rim : color;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Subtle mala thread */}
        <Circle
          cx={center}
          cy={center}
          r={ringRadius}
          stroke={trackColor}
          strokeWidth={1.6}
          fill="none"
        />

        {/* Quarter (27, 81) and Half-Mala (54) Rim Markers */}
        {visualCount >= 12
          ? [0.25, 0.5, 0.75].map((frac) => {
              const markerIdx = Math.round(visualCount * frac);
              const angle = ((markerIdx + 0.5) / (visualCount + 1)) * 2 * Math.PI - Math.PI / 2;
              const innerR = ringRadius + beadRadius + 2.5;
              const outerR = innerR + (frac === 0.5 ? 6 : 4);
              const passed = filledCount >= markerIdx;
              return (
                <Line
                  key={frac}
                  x1={center + innerR * Math.cos(angle)}
                  y1={center + innerR * Math.sin(angle)}
                  x2={center + outerR * Math.cos(angle)}
                  y2={center + outerR * Math.sin(angle)}
                  stroke={passed ? activeFill : trackColor}
                  strokeWidth={frac === 0.5 ? 2 : 1.4}
                  strokeLinecap="round"
                  opacity={passed ? 0.9 : 0.6}
                />
              );
            })
          : null}

        {/* Sumero / Guru bead at 12 o'clock */}
        <Circle
          cx={center}
          cy={guruY}
          r={beadRadius + 4.8}
          fill={activeFill}
          opacity={filledCount === 0 ? 0.22 : 0.12}
        />
        <Circle
          cx={center}
          cy={guruY}
          r={beadRadius + 2.8}
          fill={filledCount === 0 ? activeFill : trackColor}
          stroke={rimColor}
          strokeWidth={1.6}
        />

        {/* Individual Mala Beads */}
        {beads.map((b) => {
          const isCompleted = b.idx <= filledCount;
          const isCurrent = b.idx === filledCount;
          return (
            <React.Fragment key={b.idx}>
              {isCurrent ? (
                <Circle
                  cx={b.cx}
                  cy={b.cy}
                  r={beadRadius + 5.2}
                  fill={activeFill}
                  opacity={0.24}
                />
              ) : null}
              <Circle
                cx={b.cx}
                cy={b.cy}
                r={isCurrent ? beadRadius + 2.1 : beadRadius}
                fill={isCompleted ? activeFill : idleFill}
                stroke={mat ? rimColor : undefined}
                strokeWidth={mat ? (isCurrent ? 1.2 : 0.45) : 0}
                opacity={isCurrent ? 1 : isCompleted ? 0.96 : 0.52}
              />
            </React.Fragment>
          );
        })}
      </Svg>
      {children ? <View style={styles.centerContent}>{children}</View> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
