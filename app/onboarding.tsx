import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewToken,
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
  const { width } = useWindowDimensions();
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

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setActiveIndex(viewableItems[0].index);
      }
    }
  ).current;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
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
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View
              style={[
                styles.heroCircle,
                { backgroundColor: `${palette.accent}1A`, borderColor: `${palette.accent}40` },
              ]}>
              <Text style={styles.heroSymbol}>{item.symbol}</Text>
            </View>
            <Text style={[styles.title, { color: palette.text }]}>{t(item.titleKey)}</Text>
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
    paddingHorizontal: 32,
    gap: 18,
  },
  heroCircle: {
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heroSymbol: {
    fontSize: 52,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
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
