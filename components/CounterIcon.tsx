import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COUNTER_ICONS } from '@/constants/themes';

interface CounterIconProps {
  icon: string;
  color: string;
  size?: number;
}

export function CounterIcon({ icon, color, size = 44 }: CounterIconProps) {
  const option = COUNTER_ICONS.find((i) => i.id === icon) ?? COUNTER_ICONS[0];
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: `${color}1F`,
          borderColor: `${color}45`,
        },
      ]}>
      <Text style={[styles.symbol, { fontSize: size * 0.48 }]}>{option.symbol}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  symbol: {
    textAlign: 'center',
  },
});
