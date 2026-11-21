import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import type { TrackColorKey } from '@/local-data/track-colors';
import { TrackTag } from './track-tag';

export type PlanRowState = 'open' | 'minimum' | 'done';

export type PlanRowProps = {
  time: string;
  title: string;
  state: PlanRowState;
  track?: { name: string; color: TrackColorKey } | null;
  /** Omit for a row that is not tappable (done work). */
  onPress?: () => void;
  /** No hairline below the last row or next to a NowCard. */
  isLast?: boolean;
  /** Spoken state, e.g. «done»; the label reads time, title, state, track. */
  stateLabel: string;
  /** What a tap does, e.g. «starts focus»; spoken after the label. */
  hint?: string;
  testID?: string;
};

function Mark({ state }: { state: PlanRowState }) {
  const theme = useTheme();
  const { colors } = theme;
  if (state === 'done') {
    return (
      <View style={[styles.mark, { backgroundColor: colors.statusSuccess }]}>
        <ThemedText variant="micro" color="accentContrast" style={styles.glyph}>✓</ThemedText>
      </View>
    );
  }
  if (state === 'minimum') {
    return (
      <View style={[styles.mark, { backgroundColor: colors.accentSoft, borderColor: colors.accentPrimary, borderWidth: 1.5 }]}>
        <ThemedText variant="micro" color="accentPrimary" style={styles.glyph}>◐</ThemedText>
      </View>
    );
  }
  return <View style={[styles.mark, { borderColor: colors.textTertiary, borderWidth: 1.5 }]} />;
}

/** One item of the day plan: start time, state mark, title and the track tag. */
export function PlanRow({ time, title, state, track, onPress, isLast = false, stateLabel, hint, testID }: PlanRowProps) {
  const theme = useTheme();
  const settled = state !== 'open';
  const label = [time, title, stateLabel, track?.name].filter(Boolean).join(', ');
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityHint={onPress ? hint : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.grid,
        { minHeight: theme.size.planRow },
      ]}>
      <View style={[styles.timeCol, { width: theme.size.planTimeCol }]}>
        <ThemedText variant="small" color="textTertiary" style={styles.time}>{time}</ThemedText>
      </View>
      <View
        style={[
          styles.row,
          !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.separator },
        ]}>
        <Mark state={state} />
        <ThemedText
          variant="body"
          color={settled ? 'textSecondary' : 'textPrimary'}
          numberOfLines={2}
          style={[styles.title, settled && styles.settledTitle]}>
          {title}
        </ThemedText>
        {track ? <TrackTag name={track.name} color={track.color} style={styles.tag} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  timeCol: { justifyContent: 'center' },
  time: { fontVariant: ['tabular-nums'] },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  mark: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  glyph: { lineHeight: 14, fontWeight: '700' },
  title: { flex: 1 },
  settledTitle: { fontWeight: '400' },
  tag: { flexShrink: 1, maxWidth: '40%' },
});
