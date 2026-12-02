import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { CounterIcon } from '@/components/CounterIcon';
import { ProgressRing } from '@/components/ProgressRing';
import { getScriptFontFamily } from '@/constants/themes';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useTranslation } from '@/hooks/useTranslation';
import { Counter } from '@/types/japa';
import { deriveProgress } from '@/utils/counting';

interface CounterCardProps {
  counter: Counter;
  todayCount: number;
  previewMode?: boolean;
  compactGrid?: boolean;
  isDragging?: boolean;
  dragOffsetY?: number;
  onPress?: () => void;
  onQuickTap?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
  onOpenMenu?: () => void;
  onTogglePin?: () => void;
  onDragStart?: () => void;
  onDragUpdate?: (translationY: number) => void;
  onDragEnd?: () => void;
  onCardLayout?: (height: number) => void;
}

const SWIPE_ACTION_WIDTH = 170;

export const CounterCard = React.memo(function CounterCard({
  counter,
  todayCount,
  previewMode = false,
  compactGrid = false,
  isDragging = false,
  dragOffsetY = 0,
  onPress,
  onQuickTap,
  onEdit,
  onArchive,
  onDelete,
  onOpenMenu,
  onTogglePin,
  onDragStart,
  onDragUpdate,
  onDragEnd,
  onCardLayout,
}: CounterCardProps) {
  const palette = useThemePalette();
  const { t } = useTranslation();
  const progress = deriveProgress(counter.totalCount, counter.beadsPerMala);
  const color = counter.color || palette.accent;

  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);

  const closeSwipe = () => {
    translateX.set(withSpring(0, { damping: 20, stiffness: 240 }));
  };

  const panGesture = Gesture.Pan()
    .enabled(!previewMode && !isDragging)
    .activeOffsetX([-16, 16])
    .failOffsetY([-12, 12])
    .onStart(() => {
      startX.value = translateX.value;
    })
    .onUpdate((e) => {
      const next = startX.value + e.translationX;
      translateX.value = Math.max(-SWIPE_ACTION_WIDTH, Math.min(0, next));
    })
    .onEnd((e) => {
      if (translateX.value < -SWIPE_ACTION_WIDTH / 2 || e.velocityX < -450) {
        translateX.value = withSpring(-SWIPE_ACTION_WIDTH, { damping: 20, stiffness: 240 });
      } else {
        translateX.value = withSpring(0, { damping: 20, stiffness: 240 });
      }
    });

  const dragGesture = Gesture.Pan()
    .enabled(!previewMode)
    .activateAfterLongPress(240)
    .runOnJS(true)
    .onStart(() => {
      closeSwipe();
      onDragStart?.();
    })
    .onUpdate((e) => {
      onDragUpdate?.(e.translationY);
    })
    .onFinalize(() => {
      onDragEnd?.();
    });

  const composedGesture = Gesture.Race(dragGesture, panGesture);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const firstMantraLine = counter.mantraText ? counter.mantraText.split('\n')[0] : '';

  const todayMalas = Math.floor(todayCount / Math.max(1, counter.beadsPerMala));
  const goalMet = Boolean(counter.dailyGoalMalas && todayMalas >= counter.dailyGoalMalas);

  const cardInner = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: isDragging
            ? color
            : progress.currentBead > 0
              ? `${color}38`
              : palette.border,
          borderWidth: isDragging ? 2 : 1,
          shadowColor: palette.cardShadow,
        },
      ]}>
      <Pressable
        accessibilityRole={previewMode ? undefined : 'button'}
        accessibilityLabel={`${counter.name}, ${progress.currentBead} of ${progress.beadsPerMala}`}
        onPress={() => {
          if (previewMode || isDragging) return;
          if (translateX.get() < -10) {
            closeSwipe();
            return;
          }
          onPress?.();
        }}
        style={styles.cardMainArea}>
        <View style={styles.leftCol}>
          <CounterIcon icon={counter.icon} color={color} size={46} />
          <View style={styles.textCol}>
            <View style={styles.titleRow}>
              <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>
                {counter.name || t('field_name_placeholder')}
              </Text>
              {counter.pinned ? (
                <Ionicons name="pin" size={14} color={color} />
              ) : null}
              {counter.locked ? (
                <Ionicons name="lock-closed" size={13} color={palette.textMuted} />
              ) : null}
              {counter.hidden ? (
                <Ionicons name="eye-off-outline" size={13} color={palette.textMuted} />
              ) : null}
            </View>

            {firstMantraLine ? (
              <Text
                style={[
                  styles.mantraPreview,
                  {
                    color: palette.textSecondary,
                    fontFamily: getScriptFontFamily(firstMantraLine, 'sans'),
                  },
                ]}
                numberOfLines={1}>
                {firstMantraLine}
              </Text>
            ) : null}

            <View style={styles.metaRow}>
              <Text style={[styles.metaChip, { color }]}>
                {progress.malasCompleted}{' '}
                {progress.malasCompleted === 1 ? t('mala_label') : t('malas_label')}
              </Text>
              <Text style={[styles.metaDot, { color: palette.textMuted }]}>•</Text>
              <Text style={[styles.metaText, { color: palette.textMuted }]}>
                {t('total_label')}: {counter.totalCount}
              </Text>
              <Text style={[styles.metaDot, { color: palette.textMuted }]}>•</Text>
              <Text style={[styles.metaText, { color: palette.textMuted }]}>
                {t('today_label')}: {todayCount}
              </Text>
              {counter.dailyGoalMalas ? (
                <View
                  style={[
                    styles.goalBadge,
                    {
                      backgroundColor: goalMet ? `${color}22` : palette.surfaceMuted,
                      borderColor: goalMet ? `${color}55` : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.goalBadgeText,
                      { color: goalMet ? color : palette.textSecondary },
                    ]}>
                    {goalMet ? `✓ ${todayMalas}/${counter.dailyGoalMalas}M` : `${todayMalas}/${counter.dailyGoalMalas}M`}
                  </Text>
                </View>
              ) : null}
              {counter.category && counter.category !== 'universal' ? (
                <View
                  style={[
                    styles.goalBadge,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                    },
                  ]}>
                  <Text style={[styles.goalBadgeText, { color: palette.textMuted, textTransform: 'capitalize' }]}>
                    {counter.category}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <ProgressRing
          size={60}
          strokeWidth={5}
          progress={progress.progressFraction}
          color={color}
          trackColor={palette.ringTrack}>
          <View style={styles.ringTextWrap}>
            <Text style={[styles.ringNum, { color: palette.text }]}>
              {progress.currentBead}
            </Text>
            <Text style={[styles.ringDen, { color: palette.textMuted }]}>
              /{progress.beadsPerMala}
            </Text>
          </View>
        </ProgressRing>
      </Pressable>

      {!previewMode && (onTogglePin || onOpenMenu) ? (
        <View style={styles.cardTrailingBtns}>
          {onTogglePin ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={counter.pinned ? t('unpin') : t('pin')}
              hitSlop={8}
              onPress={onTogglePin}
              style={styles.pinBtn}>
              <Ionicons
                name={counter.pinned ? 'pin' : 'pin-outline'}
                size={15}
                color={counter.pinned ? color : palette.textMuted}
              />
            </Pressable>
          ) : null}
          {onOpenMenu ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${counter.name} options`}
              hitSlop={10}
              onPress={onOpenMenu}
              style={styles.pinBtn}>
              <Ionicons name="ellipsis-vertical" size={16} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!previewMode && onQuickTap ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Quick count +1 for ${counter.name}`}
          hitSlop={6}
          onPress={onQuickTap}
          style={({ pressed }) => [
            styles.quickTapBtn,
            {
              backgroundColor: `${color}1C`,
              borderColor: `${color}45`,
              opacity: pressed ? 0.72 : 1,
            },
          ]}>
          <Text style={[styles.quickTapText, { color }]}>+1</Text>
        </Pressable>
      ) : null}
    </View>
  );

  if (compactGrid) {
    return (
      <View
        style={[
          styles.gridCard,
          {
            backgroundColor: palette.surface,
            borderColor: progress.currentBead > 0 ? `${color}38` : palette.border,
            shadowColor: palette.cardShadow,
          },
        ]}>
        <Pressable onPress={onPress} style={styles.gridTopPress}>
          <View style={styles.gridHeadRow}>
            <CounterIcon icon={counter.icon} color={color} size={34} />
            <ProgressRing
              size={48}
              strokeWidth={4}
              progress={progress.progressFraction}
              color={color}
              trackColor={palette.ringTrack}>
              <Text style={[styles.ringNum, { color: palette.text, fontSize: 12 }]}>
                {progress.currentBead}
              </Text>
            </ProgressRing>
          </View>
          <Text style={[styles.name, { color: palette.text, fontSize: 15 }]} numberOfLines={1}>
            {counter.name || t('field_name_placeholder')}
          </Text>
          <Text style={[styles.metaText, { color: palette.textMuted }]} numberOfLines={1}>
            {progress.malasCompleted}M · {t('today_label')}: {todayCount}
          </Text>
        </Pressable>
        <View style={styles.gridBottomActions}>
          {onQuickTap ? (
            <Pressable
              onPress={onQuickTap}
              style={[
                styles.gridQuickBtn,
                { backgroundColor: `${color}1C`, borderColor: `${color}45` },
              ]}>
              <Text style={[styles.quickTapText, { color }]}>+1</Text>
            </Pressable>
          ) : null}
          {onOpenMenu ? (
            <Pressable onPress={onOpenMenu} style={styles.pinBtn}>
              <Ionicons name="ellipsis-horizontal" size={16} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  if (previewMode) {
    return cardInner;
  }

  return (
    <View
      onLayout={(e) => onCardLayout?.(e.nativeEvent.layout.height + 12)}
      style={[
        styles.swipeWrap,
        isDragging && styles.swipeWrapDragging,
        {
          transform: [{ translateY: dragOffsetY }, { scale: isDragging ? 1.025 : 1 }],
        },
      ]}>
      {!isDragging ? (
        <View style={styles.actionsBehind}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('edit')}
            onPress={() => {
              closeSwipe();
              onEdit?.();
            }}
            style={({ pressed }) => [
              styles.swipeBtn,
              { backgroundColor: '#3B6FD9', opacity: pressed ? 0.8 : 1 },
            ]}>
            <Ionicons name="create-outline" size={20} color="#FFFFFF" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={counter.archived ? t('unarchive') : t('archive')}
            onPress={() => {
              closeSwipe();
              onArchive?.();
            }}
            style={({ pressed }) => [
              styles.swipeBtn,
              { backgroundColor: '#C9831B', opacity: pressed ? 0.8 : 1 },
            ]}>
            <Ionicons
              name={counter.archived ? 'arrow-undo-outline' : 'archive-outline'}
              size={20}
              color="#FFFFFF"
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('delete')}
            onPress={() => {
              closeSwipe();
              onDelete?.();
            }}
            style={({ pressed }) => [
              styles.swipeBtn,
              { backgroundColor: palette.danger, opacity: pressed ? 0.8 : 1 },
            ]}>
            <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : null}

      <GestureDetector gesture={composedGesture}>
        <Animated.View style={cardAnimStyle}>{cardInner}</Animated.View>
      </GestureDetector>
    </View>
  );
});

const styles = StyleSheet.create({
  swipeWrap: {
    position: 'relative',
    marginBottom: 12,
    borderRadius: 20,
    zIndex: 1,
  },
  swipeWrapDragging: {
    zIndex: 50,
    elevation: 10,
  },
  actionsBehind: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    paddingRight: 10,
  },
  swipeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderRadius: 22,
    borderWidth: 1,
    gap: 6,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  cardMainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  textCol: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontSize: 16.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  mantraPreview: {
    fontFamily: Platform.select({
      ios: 'NotoSansDevanagari_500Medium',
      android: 'NotoSansDevanagari_500Medium',
      default: undefined,
    }),
    fontSize: 14,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 2,
  },
  metaChip: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaDot: {
    fontSize: 11,
  },
  metaText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  goalBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  goalBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  ringTextWrap: {
    alignItems: 'center',
  },
  ringNum: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    lineHeight: 16,
  },
  ringDen: {
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  pinBtn: {
    padding: 4,
  },
  cardTrailingBtns: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickTapBtn: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  quickTapText: {
    fontSize: 12.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  gridCard: {
    flex: 1,
    margin: 5,
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
    gap: 8,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  gridTopPress: {
    gap: 6,
  },
  gridHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridBottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  gridQuickBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
});
