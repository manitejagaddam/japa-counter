import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useJapaStore } from '@/store/useJapaStore';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICON_MAP: Record<
  string,
  { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }
> = {
  index: { active: 'radio-button-on', inactive: 'radio-button-on-outline' },
  stats: { active: 'stats-chart', inactive: 'stats-chart-outline' },
  settings: { active: 'settings', inactive: 'settings-outline' },
};

export function FloatingDockTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: TabBarProps) {
  const palette = useThemePalette();
  const insets = useSafeAreaInsets();
  const reduceMotion = useJapaStore((s) => s.settings.reduceMotion);
  const [trackWidth, setTrackWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const indicatorX = useSharedValue(0);
  const routeCount = Math.max(1, state.routes.length);
  const tabWidth = trackWidth > 0 ? trackWidth / routeCount : 0;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (tabWidth > 0) {
      const targetX = state.index * tabWidth;
      if (reduceMotion) {
        indicatorX.set(targetX);
      } else {
        indicatorX.set(
          withSpring(targetX, {
            damping: 20,
            stiffness: 240,
            mass: 0.75,
          })
        );
      }
    }
  }, [indicatorX, reduceMotion, state.index, tabWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  if (keyboardVisible) {
    return null;
  }

  const shellBg = palette.isDark
    ? 'rgba(20, 20, 24, 0.94)'
    : palette.mode === 'saffron'
      ? 'rgba(255, 250, 242, 0.95)'
      : 'rgba(255, 255, 255, 0.95)';
  const shellBorder = palette.isDark ? 'rgba(255, 255, 255, 0.14)' : palette.border;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockAnchor,
        {
          bottom: Math.max(12, insets.bottom + 8),
        },
      ]}>
      <View
        style={[
          styles.dockShell,
          {
            backgroundColor: shellBg,
            borderColor: shellBorder,
            shadowOpacity: palette.isDark ? 0.5 : 0.15,
          },
        ]}>
        <View
          onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
          style={styles.dockTrack}>
          {tabWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.activePill,
                {
                  width: tabWidth,
                  backgroundColor: `${palette.accent}1B`,
                  borderColor: `${palette.accent}45`,
                },
                indicatorStyle,
              ]}>
              <View style={[styles.activeGlowBar, { backgroundColor: palette.accent }]} />
            </Animated.View>
          ) : null}

          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? route.name;
            const isFocused = state.index === index;
            const iconPair = ICON_MAP[route.name] ?? ICON_MAP.index;

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                if (Platform.OS !== 'web') {
                  void Haptics.selectionAsync().catch(() => {});
                }
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.tabBtn}>
                <Ionicons
                  name={isFocused ? iconPair.active : iconPair.inactive}
                  size={21}
                  color={isFocused ? palette.accent : palette.textMuted}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: isFocused ? palette.accent : palette.textMuted,
                      fontWeight: isFocused ? '700' : '600',
                    },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dockAnchor: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 40,
  },
  dockShell: {
    width: '100%',
    maxWidth: 420,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    padding: 5,
    elevation: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  dockTrack: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
  },
  activeGlowBar: {
    width: 24,
    height: 3,
    borderRadius: 2,
    marginTop: 2,
  },
  tabBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 2,
  },
  tabLabel: {
    fontSize: 11,
  },
});
