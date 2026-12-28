import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import type { TrackColorKey } from '@/local-data/track-colors';
import { trackColors } from '@/theme/track-color';
import { ProgressRail } from './progress-rail';

export type HabitTileProps = {
  name: string;
  track?: { name: string; color: TrackColorKey } | null;
  /** Logged so far, e.g. «20»; omit for a yes/no habit with nothing marked. */
  value?: string | null;
  /** Caption after the value, e.g. «/ 20 мин». */
  target?: string | null;
  /** 0..1; the rail shows only when something is logged. */
  ratio?: number;
  /** 1-tap check-in button for yes/no habits directly on the tile. */
  checked?: boolean;
  onToggleDone?: () => void;
  toggleLabel?: string;
  toggleTestID?: string;
  /** Quiet note in place of «Найти время» when the habit was skipped today. */
  skippedLabel?: string | null;
  findTimeLabel?: string;
  undoSkipLabel?: string;
  onPress: () => void;
  onFindTime?: () => void;
  onUndoSkip?: () => void;
  undoSkipTestID?: string;
  /** Opens the quick actions (Start, Done, Minimum, Skip). */
  onLongPress?: () => void;
  accessibilityActions?: { name: string; label: string }[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  /** E.g. «Долгое нажатие открывает действия». */
  accessibilityHint?: string;
  testID?: string;
};

/**
 * A habit without a time in today's plan, filled in its track's colour. A tap
 * opens the habit, «Найти время» opens the slot picker, a long press the quick actions.
 */
export function HabitTile({
  name,
  track,
  value,
  target,
  ratio = 0,
  checked = false,
  onToggleDone,
  toggleLabel,
  toggleTestID,
  skippedLabel,
  findTimeLabel,
  undoSkipLabel,
  onPress,
  onFindTime,
  onUndoSkip,
  undoSkipTestID,
  onLongPress,
  accessibilityActions,
  onAccessibilityAction,
  accessibilityHint,
  testID,
}: HabitTileProps) {
  const theme = useTheme();
  // The inner links sit inside the grouped tile, so screen readers reach them as actions.
  const a11yActions = [
    ...(accessibilityActions ?? []),
    ...(skippedLabel
      ? onUndoSkip ? [{ name: 'undo-skip', label: undoSkipLabel ?? '' }] : []
      : onFindTime && findTimeLabel ? [{ name: 'find-time', label: findTimeLabel }] : []),
  ];
  const reducedMotion = useReducedMotion();
  const palette = track ? trackColors(theme.colors, track.color) : null;
  const skipped = Boolean(skippedLabel);
  // On the saturated fill every text and mark uses `on`, the only colour with guaranteed contrast.
  const on = skipped ? null : palette?.on ?? null;
  const nameColor = on ?? (skipped ? theme.colors.textSecondary : theme.colors.textPrimary);
  const mutedColor = on ?? theme.colors.textSecondary;
  const trackNameColor = on ?? (skipped ? theme.colors.textSecondary : palette?.base);
  const linkColor = on ?? palette?.base ?? theme.colors.accentPrimary;
  const markColor = on ?? theme.colors.accentPrimary;
  const markGlyph = on ? palette!.fill : theme.colors.accentContrast;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[track?.name, name, value && target ? `${value} ${target}` : value, skippedLabel]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint={accessibilityHint}
      accessibilityActions={a11yActions}
      onAccessibilityAction={(event) => {
        const name = event.nativeEvent.actionName;
        if (name === 'find-time') onFindTime?.();
        else if (name === 'undo-skip') onUndoSkip?.();
        else onAccessibilityAction?.(event);
      }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.tile,
        skipped
          ? [
              styles.skipped,
              {
                backgroundColor: palette?.tint ?? theme.colors.backgroundElevated,
                borderColor: theme.colors.separator,
                borderRadius: theme.radius.lg,
              },
              pressed && styles.pressed,
            ]
          : [
              palette
                ? { backgroundColor: palette.fill, borderRadius: theme.radius.lg }
                : cardSurface(theme),
              tactileStyle({
                pressed,
                edgeColor: palette?.edge ?? theme.colors.separator,
                depth: palette ? theme.edge.control : theme.edge.card,
                reducedMotion,
              }),
            ],
      ]}>
      <View style={styles.headRow}>
        <View style={styles.headText}>
          {track ? (
            <ThemedText variant="micro" numberOfLines={1} style={{ color: trackNameColor }}>
              {track.name}
            </ThemedText>
          ) : null}
          <ThemedText variant="small" numberOfLines={2} style={[styles.name, { color: nameColor }]}>
            {name}
          </ThemedText>
        </View>
        {onToggleDone && !skippedLabel ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={toggleLabel ?? name}
            hitSlop={8}
            onPress={(event) => {
              event.stopPropagation?.();
              onToggleDone();
            }}
            testID={toggleTestID ?? (testID ? `${testID}-toggle` : undefined)}
            style={({ pressed }) => [
              styles.checkBtn,
              {
                backgroundColor: checked ? markColor : 'transparent',
                borderColor: markColor,
                opacity: pressed ? 0.72 : 1,
              },
            ]}>
            {checked ? (
              <Ionicons name="checkmark" size={20} color={markGlyph} />
            ) : null}
          </Pressable>
        ) : null}
      </View>
      {skippedLabel ? (
        <ThemedText variant="caption" color="textSecondary">
          {skippedLabel}
        </ThemedText>
      ) : value ? (
        <ThemedText variant="body" style={[styles.value, { color: nameColor }]}>
          {value}
          {target ? (
            <ThemedText variant="caption" style={{ color: mutedColor }}>{` ${target}`}</ThemedText>
          ) : null}
        </ThemedText>
      ) : null}
      {ratio > 0 && !skippedLabel ? (
        <ProgressRail
          ratio={ratio}
          fillColor={on ?? theme.colors.accentPrimary}
          // 0x33 is ~0.2 alpha; theme colours are #RRGGBB.
          trackColor={on ? `${on}33` : undefined}
          height={4}
          testID={testID ? `${testID}-rail` : undefined}
        />
      ) : null}
      {skippedLabel ? (
        onUndoSkip ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={onUndoSkip} testID={undoSkipTestID}>
            <ThemedText variant="caption" style={[styles.link, { color: linkColor }]}>{undoSkipLabel}</ThemedText>
          </Pressable>
        ) : null
      ) : onFindTime && findTimeLabel ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onFindTime} testID={testID ? `${testID}-find-time` : undefined}>
          <ThemedText variant="caption" style={[styles.link, { color: linkColor }]}>{findTimeLabel}</ThemedText>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 0, paddingVertical: 10, paddingHorizontal: 12, gap: 6 },
  skipped: { borderWidth: 2 },
  pressed: { opacity: 0.85 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  checkBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontWeight: '600' },
  value: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  link: { fontWeight: '600' },
});
