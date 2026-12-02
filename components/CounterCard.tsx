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
  reorderMode?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  isDragging?: boolean;
  dragOffsetY?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
  onOpenMenu?: () => void;
  onTogglePin?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDragStart?: () => void;
  onDragUpdate?: (translationY: number) => void;
  onDragEnd?: () => void;
  onCardLayout?: (height: number) => void;
}

const SWIPE_ACTION_WIDTH = 174;

export const CounterCard = React.memo(function CounterCard({
  counter,
  todayCount,
  previewMode = false,
  reorderMode = false,
  isFirst = false,
  isLast = false,
  isDragging = false,
  dragOffsetY = 0,
  onPress,
  onLongPress,
  onEdit,
  onArchive,
  onDelete,
  onOpenMenu,
  onTogglePin,
  onMoveUp,
  onMoveDown,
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
    translateX.value = withSpring(0, { damping: 20, stiffness: 240 });
  };

  const panGesture = Gesture.Pan()
    .enabled(!previewMode && !reorderMode)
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

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const dragHandleGesture = Gesture.Pan()
    .enabled(reorderMode && !previewMode)
    .runOnJS(true)
    .activeOffsetY([-4, 4])
    .onStart(() => {
      onDragStart?.();
    })
    .onUpdate((e) => {
      onDragUpdate?.(e.translationY);
    })
    .onFinalize(() => {
      onDragEnd?.();
    });

  const firstMantraLine = counter.mantraText ? counter.mantraText.split('\n')[0] : '';

  const cardInner = (
    <Pressable
      accessibilityRole={previewMode ? undefined : 'button'}
      accessibilityLabel={`${counter.name}, ${progress.currentBead} of ${progress.beadsPerMala}`}
      onLongPress={() => {
        if (!previewMode && !reorderMode) {
          onLongPress?.();
        }
      }}
      delayLongPress={320}
      onPress={() => {
        if (previewMode || reorderMode) return;
        if (translateX.value < -10) {
          closeSwipe();
          return;
        }
        onPress?.();
      }}
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: isDragging ? color : palette.border,
          borderWidth: isDragging ? 1.8 : 1,
          shadowColor: palette.cardShadow,
        },
      ]}>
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
          </View>
        </View>
      </View>

      {reorderMode ? (
        <View style={styles.reorderCluster}>
          <View style={styles.reorderBtns}>
            <Pressable
              accessibilityLabel={t('move_up')}
              disabled={isFirst}
              onPress={onMoveUp}
              style={[
                styles.reorderBtn,
                { backgroundColor: palette.surfaceMuted, opacity: isFirst ? 0.35 : 1 },
              ]}>
              <Ionicons name="chevron-up" size={16} color={palette.text} />
            </Pressable>
            <Pressable
              accessibilityLabel={t('move_down')}
              disabled={isLast}
              onPress={onMoveDown}
              style={[
                styles.reorderBtn,
                { backgroundColor: palette.surfaceMuted, opacity: isLast ? 0.35 : 1 },
              ]}>
              <Ionicons name="chevron-down" size={16} color={palette.text} />
            </Pressable>
          </View>
          <GestureDetector gesture={dragHandleGesture}>
            <View
              accessibilityLabel={t('drag_hint')}
              style={[styles.dragHandle, { backgroundColor: `${color}1A` }]}>
              <Ionicons name="reorder-three" size={24} color={color} />
            </View>
          </GestureDetector>
        </View>
      ) : (
        <View style={styles.rightCol}>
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
          {!previewMode && (onTogglePin || onOpenMenu) ? (
            <View style={styles.cardTrailingBtns}>
              {onTogglePin ? (
                <Pressable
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
        </View>
      )}
    </Pressable>
  );

  if (previewMode) {
    return cardInner;
  }

  if (reorderMode) {
    return (
      <View
        onLayout={(e) => onCardLayout?.(e.nativeEvent.layout.height + 12)}
        style={[
          styles.reorderCardWrap,
          {
            zIndex: isDragging ? 50 : 1,
            elevation: isDragging ? 8 : 0,
            transform: [{ translateY: dragOffsetY }, { scale: isDragging ? 1.02 : 1 }],
          },
        ]}>
        {cardInner}
      </View>
    );
  }

  return (
    <View style={styles.swipeWrap}>
      <View style={styles.actionsBehind}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('edit')}
          onPress={() => {
            closeSwipe();
            onEdit?.();
          }}
          style={[styles.swipeBtn, { backgroundColor: '#3B6FD9' }]}>
          <Ionicons name="create-outline" size={20} color="#FFFFFF" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={counter.archived ? t('unarchive') : t('archive')}
          onPress={() => {
            closeSwipe();
            onArchive?.();
          }}
          style={[styles.swipeBtn, { backgroundColor: '#C9831B' }]}>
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
          style={[styles.swipeBtn, { backgroundColor: palette.danger }]}>
          <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <GestureDetector gesture={panGesture}>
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
    overflow: 'hidden',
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
    gap: 6,
    paddingRight: 4,
  },
  swipeBtn: {
    width: 52,
    height: '88%',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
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
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  reorderCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reorderCardWrap: {
    marginBottom: 12,
  },
  dragHandle: {
    width: 42,
    height: 60,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtns: {
    flexDirection: 'column',
    gap: 6,
  },
  reorderBtn: {
    width: 34,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
