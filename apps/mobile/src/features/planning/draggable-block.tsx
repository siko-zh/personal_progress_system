import { useState, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { hapticCommit } from '@/lib/haptics';
import { timeOfDay } from '@/local-data/time';
import { DAY_AXIS, PLACE_STEP_MINUTES } from './time';

/** How long a finger rests on a block before it lifts for dragging. */
export const LIFT_AFTER_MS = 350;
const HIT_SLOP = { top: 7, bottom: 7 };

/**
 * Minutes a drag of `translationY` moves a block, in quarter hours, kept
 * inside the day: an 18:00–19:00 block cannot start before 00:00 or end after 24:00.
 */
export function dragDeltaMinutes(translationY: number, startMinutes: number, endMinutes: number): number {
  const raw = (translationY / DAY_AXIS.hourHeight) * 60;
  const snapped = Math.round(raw / PLACE_STEP_MINUTES) * PLACE_STEP_MINUTES;
  return Math.min(Math.max(snapped, -startMinutes), 24 * 60 - endMinutes);
}

/**
 * A planned action on the day axis (CAL007): a tap opens it, a long press
 * lifts it and a drag moves it in quarter hours. The new time shows while
 * dragging; the move is validated on drop and the block returns if it fails.
 */
export function DraggableBlock({
  taskId,
  title,
  startMinutes,
  endMinutes,
  style,
  textColor,
  accessibilityLabel,
  children,
  onOpen,
  onMove,
}: {
  taskId: string;
  /** Shown with the new time while the block is dragged. */
  title: string;
  startMinutes: number;
  endMinutes: number;
  style: StyleProp<ViewStyle>;
  /** Readable on the block's fill; used by the drag preview. */
  textColor: string;
  accessibilityLabel: string;
  children: ReactNode;
  onOpen: () => void;
  /** Resolves once the move is saved or rejected; the block settles then. */
  onMove: (startTime: string) => Promise<unknown>;
}) {
  const reducedMotion = useReducedMotion();
  const offset = useSharedValue(0);
  const lifted = useSharedValue(0);
  // Re-renders only when the snapped time changes: React skips an identical state.
  const [preview, showPreview] = useState<number | null>(null);
  const settle = () => {
    offset.value = 0;
    lifted.value = 0;
    showPreview(null);
  };

  const drag = Gesture.Pan()
    .runOnJS(true)
    .activateAfterLongPress(LIFT_AFTER_MS)
    .hitSlop(HIT_SLOP)
    .onStart(() => {
      lifted.value = 1;
      showPreview(0);
      void hapticCommit();
    })
    .onUpdate((event) => {
      offset.value = event.translationY;
      showPreview(dragDeltaMinutes(event.translationY, startMinutes, endMinutes));
    })
    .onEnd((event, success) => {
      const delta = dragDeltaMinutes(event.translationY, startMinutes, endMinutes);
      if (!success || delta === 0) {
        settle();
        return;
      }
      // Rest on the snapped slot while the move is saved.
      offset.value = (delta / 60) * DAY_AXIS.hourHeight;
      void onMove(timeOfDay(startMinutes + delta)).finally(settle);
    })
    .withTestId(`calendar-drag-${taskId}`);
  const tap = Gesture.Tap()
    .runOnJS(true)
    .hitSlop(HIT_SLOP)
    .onEnd((_event, success) => {
      if (success) onOpen();
    })
    .withTestId(`calendar-tap-${taskId}`);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: offset.value },
      { scale: reducedMotion ? 1 : 1 + lifted.value * 0.02 },
    ],
    opacity: 1 - lifted.value * 0.08,
    zIndex: lifted.value ? 10 : 3,
  }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(drag, tap)}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'activate') onOpen();
        }}
        style={[style, animatedStyle]}
        testID={`calendar-block-${taskId}`}>
        {preview !== null ? (
          <>
            <ThemedText variant="small" numberOfLines={1} style={{ color: textColor }}>{title}</ThemedText>
            <ThemedText variant="caption" style={[styles.preview, { color: textColor }]} testID={`calendar-drag-preview-${taskId}`}>
              {timeOfDay(startMinutes + preview)}–{timeOfDay(endMinutes + preview)}
            </ThemedText>
          </>
        ) : (
          children
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  preview: { fontWeight: '600' },
});
