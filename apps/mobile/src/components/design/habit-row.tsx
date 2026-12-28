import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { TrackColorKey } from '@/local-data/track-colors';
import { Chip } from './chip';
import { ProgressRail } from './progress-rail';
import { TrackTag } from './track-tag';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';

export type HabitRowStatus = 'open' | 'done' | 'minimum' | 'skipped';

export type HabitRowProps = {
  title: string;
  goalTitle?: string | null;
  /** With a goalTitle, shows the track as a coloured tag instead of plain text. */
  goalColor?: TrackColorKey | null;
  /** e.g. "24 / 60 min" */
  progressLabel?: string | null;
  ratio?: number;
  status?: HabitRowStatus;
  statusLabel?: string | null;
  actions?: ReactNode;
  onPress?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const MARK: Record<HabitRowStatus, string> = {
  open: '○',
  done: '✓',
  minimum: '◐',
  skipped: '',
};

/**
 * An action, not a database row: name → goal → today's effort → state.
 * Rail is the story; state is a mark + word, not a generic badge.
 */
export function HabitRow({
  title,
  goalTitle,
  goalColor,
  progressLabel,
  ratio,
  status = 'open',
  statusLabel,
  actions,
  onPress,
  testID,
  style,
}: HabitRowProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const settled = status !== 'open';
  const showRail = ratio != null && status !== 'skipped';
  const markColor =
    status === 'done'
      ? theme.colors.statusSuccess
      : status === 'minimum'
        ? theme.colors.accentPrimary
        : status === 'skipped'
          ? theme.colors.textTertiary
          : theme.colors.accentPrimary;

  const body = (
    <>
      <View style={styles.top}>
        <View
          style={[
            styles.mark,
            {
              borderColor: markColor,
              borderStyle: status === 'skipped' ? 'dashed' : 'solid',
              backgroundColor: settled && status !== 'skipped' ? theme.colors.accentSoft : 'transparent',
            },
          ]}>
          <ThemedText variant="small" style={{ color: markColor, fontWeight: '700' }}>
            {MARK[status]}
          </ThemedText>
        </View>
        <View style={styles.info}>
          <ThemedText variant="headline" numberOfLines={2}>
            {title}
          </ThemedText>
          {goalTitle && goalColor ? (
            <TrackTag name={goalTitle} color={goalColor} testID={testID ? `${testID}-track` : undefined} />
          ) : goalTitle ? (
            <ThemedText variant="small" color="textTertiary" numberOfLines={1}>
              {goalTitle}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText
          variant="body"
          color={status === 'skipped' ? 'textTertiary' : 'textPrimary'}
          style={styles.progressLabel}>
          {progressLabel ?? ''}
        </ThemedText>
      </View>

      {showRail ? (
        <ProgressRail
          ratio={ratio ?? 0}
          color={status === 'done' ? 'statusSuccess' : status === 'minimum' ? 'momentumMedium' : 'accentPrimary'}
          height={8}
          testID={testID ? `${testID}-rail` : undefined}
        />
      ) : null}

      {statusLabel && status === 'skipped' ? (
        <Chip label={statusLabel} testID={testID ? `${testID}-status` : undefined} />
      ) : statusLabel ? (
        <ThemedText
          variant="caption"
          color="accentPrimary"
          testID={testID ? `${testID}-status` : undefined}>
          {statusLabel}
        </ThemedText>
      ) : null}

      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </>
  );

  const rowStyle = [
    styles.row,
    cardSurface(theme),
    {
      opacity: status === 'skipped' ? 0.7 : 1,
    },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={[title, goalTitle, progressLabel, statusLabel].filter(Boolean).join('. ')}
        onPress={onPress}
        style={({ pressed }) => [
          rowStyle,
          tactileStyle({ pressed, edgeColor: theme.colors.separator, depth: theme.edge.card, reducedMotion }),
        ]}>
        {body}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={rowStyle}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 10,
    alignSelf: 'stretch',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginVertical: 5,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 1,
  },
  progressLabel: {
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    paddingLeft: 42,
  },
});
