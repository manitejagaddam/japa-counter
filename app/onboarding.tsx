import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { useJapaStore } from '@/store/useJapaStore';

interface SlideItem {
  key: string;
  symbol: string;
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: 'onboarding_title_1' | 'onboarding_title_2' | 'onboarding_title_3';
  descKey: 'onboarding_desc_1' | 'onboarding_desc_2' | 'onboarding_desc_3';
}

const SLIDES: SlideItem[] = [
  {
    key: '1',
    symbol: 'ॐ',
    icon: 'radio-button-on',
    titleKey: 'onboarding_title_1',
    descKey: 'onboarding_desc_1',
  },
  {
    key: '2',
    symbol: '📿',
    icon: 'sparkles',
    titleKey: 'onboarding_title_2',
    descKey: 'onboarding_desc_2',
  },
  {
    key: '3',
    symbol: '🪷',
    icon: 'shield-checkmark',
    titleKey: 'onboarding_title_3',
    descKey: 'onboarding_desc_3',
  },
];

export default function OnboardingScreen() {
  const { width, height } = useWindowDimensions();
  const isCompact = height < 700;
  const palette = useThemePalette();
  const { t } = useTranslation();
  const router = useRouter();
  const updateSettings = useJapaStore((s) => s.updateSettings);

  const listRef = useRef<FlatList<SlideItem>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const finishOnboarding = async () => {
    await updateSettings({ onboardingCompleted: true });
    router.replace('/(tabs)');
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      void finishOnboarding();
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.background }]}
      edges={['top', 'bottom']}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('skip')}
          onPress={() => void finishOnboarding()}
          style={styles.skipBtn}>
          <Text style={[styles.skipText, { color: palette.textSecondary }]}>{t('skip')}</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
          setActiveIndex(idx);
        }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }, isCompact && styles.slideCompact]}>
            <View
              style={[
                styles.heroOuterHalo,
                isCompact && styles.heroOuterHaloCompact,
                { borderColor: `${palette.accent}28`, backgroundColor: `${palette.accent}09` },
              ]}>
              <View
                style={[
                  styles.heroCircle,
                  isCompact && styles.heroCircleCompact,
                  { backgroundColor: `${palette.accent}1A`, borderColor: `${palette.accent}48` },
                ]}>
                <Text style={[styles.heroSymbol, isCompact && styles.heroSymbolCompact]}>
                  {item.symbol}
                </Text>
              </View>
            </View>
            <Text style={[styles.title, isCompact && styles.titleCompact, { color: palette.text }]}>
              {t(item.titleKey)}
            </Text>
            <Text style={[styles.desc, { color: palette.textSecondary }]}>{t(item.descKey)}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((s, idx) => (
            <View
              key={s.key}
              style={[
                styles.dot,
                {
                  width: idx === activeIndex ? 24 : 8,
                  backgroundColor: idx === activeIndex ? palette.accent : palette.border,
                },
              ]}
            />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={activeIndex === SLIDES.length - 1 ? t('get_started') : t('next')}
          onPress={handleNext}
          style={[styles.primaryBtn, { backgroundColor: palette.accent }]}>
          <Text style={styles.primaryBtnText}>
            {activeIndex === SLIDES.length - 1 ? t('get_started') : t('next')}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topRow: {
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 16,
  },
  slideCompact: {
    gap: 12,
  },
  heroOuterHalo: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heroOuterHaloCompact: {
    width: 124,
    height: 124,
    borderRadius: 62,
    marginBottom: 4,
  },
  heroCircle: {
    width: 122,
    height: 122,
    borderRadius: 61,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCircleCompact: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  heroSymbol: {
    fontSize: 52,
  },
  heroSymbolCompact: {
    fontSize: 42,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: 22,
  },
  desc: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 320,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    gap: 20,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 54,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
