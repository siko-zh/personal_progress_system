import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import type { TrackColorKey } from '@/local-data/track-colors';
import { trackColors } from '@/theme/track-color';
import { usePopStyle } from './motion';
import { ParticleBurst } from './particle-burst';
import { TrackTag } from './track-tag';

export type PlanRowState = 'open' | 'minimum' | 'done';

export type PlanRowProps = {
  time: string;
  title: string;
  state: PlanRowState;
  track?: { name: string; color: TrackColorKey } | null;
  /** Omit for a row that is not tappable (done work). */
  onPress?: () => void;
  /** Spoken state, e.g. «done»; the label reads time, title, state, track. */
  stateLabel: string;
  /** What a tap does, e.g. «starts focus»; spoken after the label. */
  hint?: string;
  /** The user has just marked this: a row that mounts already done springs and bursts once. */
  celebrate?: boolean;
  testID?: string;
};

type DonePalette = { fill: string; edge: string; on: string };

function Mark({ state, ring, tint, done }: { state: PlanRowState; ring: string | null; tint: string; done: DonePalette }) {
  const { colors } = useTheme();
  if (state === 'done') {
    return (
      <View style={[styles.mark, { backgroundColor: done.on, borderColor: done.on }]}>
        <ThemedText variant="micro" style={[styles.glyph, { color: done.fill }]}>✓</ThemedText>
      </View>
    );
  }
  if (state === 'minimum') {
    const color = ring ?? colors.accentPrimary;
    return (
      <View style={[styles.mark, { backgroundColor: tint, borderColor: color }]}>
        <ThemedText variant="micro" style={[styles.glyph, { color }]}>◐</ThemedText>
      </View>
    );
  }
  return <View style={[styles.mark, { borderColor: ring ?? colors.textTertiary }]} />;
}

/** One item of the day plan: start time, state mark, title and the track tag. */
export function PlanRow({ time, title, state, track, onPress, stateLabel, hint, celebrate = false, testID }: PlanRowProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const palette = track ? trackColors(theme.colors, track.color) : null;
  const done = palette ?? {
    fill: theme.colors.successFill,
    edge: theme.colors.successEdge,
    on: theme.colors.successOn,
  };
  const isDone = state === 'done';
  // Holding the pop back for one render makes a celebrated row spring on mount.
  const [mounted, setMounted] = useState(!celebrate);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const pop = usePopStyle(isDone && mounted);
  const celebrating = celebrate && isDone;
  // Narrow phones give the title the full width and put the track under it.
  const narrow = useWindowDimensions().width < 360;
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
        // Above the next row, so it does not cover the particles.
        celebrating && styles.celebrating,
        { minHeight: theme.size.planRow },
      ]}>
      {({ pressed }) => (
        <>
          <View style={[styles.timeCol, { width: theme.size.planTimeCol }]}>
            <ThemedText variant="small" color="textTertiary" style={styles.time}>{time}</ThemedText>
          </View>
          <View
            testID={testID ? `${testID}-card` : undefined}
            style={[
              styles.row,
              cardSurface(theme),
              isDone && { backgroundColor: done.fill, borderColor: done.edge },
              tactileStyle({
                pressed,
                edgeColor: isDone ? done.edge : theme.colors.separator,
                depth: theme.edge.card,
                reducedMotion,
              }),
            ]}>
            <View style={celebrating && styles.celebrating}>
              <Animated.View style={pop}>
                <Mark
                  state={state}
                  ring={palette?.base ?? null}
                  tint={palette?.tint ?? theme.colors.accentSoft}
                  done={done}
                />
              </Animated.View>
              <ParticleBurst
                playKey={celebrating ? 1 : 0}
                colors={[done.on, done.edge, theme.colors.accentHeroText, theme.colors.accentCta]}
                testID={testID ? `${testID}-burst` : undefined}
              />
            </View>
            <View style={[styles.body, !narrow && styles.bodyWide]}>
              <ThemedText
                variant="body"
                color={settled ? 'textSecondary' : 'textPrimary'}
                numberOfLines={2}
                style={[!narrow && styles.title, settled && styles.settledTitle, isDone && { color: done.on }]}>
                {title}
              </ThemedText>
              {track ? <TrackTag name={track.name} color={track.color} style={!narrow && styles.tag} /> : null}
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The parent stacks rows without a gap; the margin leaves 10 px for each card's edge.
  grid: { flexDirection: 'row', alignItems: 'stretch', gap: 8, marginVertical: 5 },
  celebrating: { zIndex: 1 },
  timeCol: { justifyContent: 'center' },
  time: { fontVariant: ['tabular-nums'] },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10 },
  mark: { width: 28, height: 28, borderRadius: 14, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  glyph: { lineHeight: 14, fontWeight: '700' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  bodyWide: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1 },
  settledTitle: { fontWeight: '400' },
  tag: { flexShrink: 1, maxWidth: '40%', alignSelf: 'center' },
});
