import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import { useAnimatedRailStyle } from './motion';

export type ProgressRailProps = {
  /** 0..1 fill ratio */
  ratio: number;
  color?: 'accentPrimary' | 'momentumHigh' | 'momentumMedium' | 'momentumLow' | 'statusSuccess';
  /** Explicit hex color override (e.g. a track's own color inside a tinted HabitTile). */
  fillColor?: string;
  height?: number;
  /** Explicit unfilled-track colour, for rails on a saturated surface. */
  trackColor?: string;
  /** show a notch at the planned target (0..1) */
  targetAt?: number | null;
  testID?: string;
};

/**
 * The progress language of PPS. Thick enough to feel like accumulation.
 * Animates toward `ratio` — communicates state, never decoration.
 */
export function ProgressRail({
  ratio,
  color = 'accentPrimary',
  fillColor,
  height = 8,
  trackColor,
  targetAt,
  testID,
}: ProgressRailProps) {
  const theme = useTheme();
  const clamped = Math.min(1, Math.max(0, ratio));
  const animatedFill = useAnimatedRailStyle(clamped);
  const targetPct =
    targetAt == null ? null : Math.min(100, Math.max(0, Math.round(targetAt * 100)));

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.track,
        {
          height,
          backgroundColor: trackColor ?? theme.colors.progressTrack,
          borderRadius: theme.radius.full,
        },
      ]}>
      <Animated.View
        style={[
          styles.fill,
          animatedFill,
          {
            height,
            backgroundColor: fillColor ?? theme.colors[color],
            borderRadius: theme.radius.full,
          },
        ]}
      />
      {targetPct != null ? (
        <View
          testID={testID ? `${testID}-target` : undefined}
          style={[
            styles.target,
            {
              left: `${targetPct}%`,
              backgroundColor: theme.colors.textPrimary,
              height: height + 6,
              top: -3,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    alignSelf: 'stretch',
    overflow: 'visible',
  },
  fill: { position: 'absolute', left: 0, top: 0 },
  target: {
    position: 'absolute',
    width: 2,
    borderRadius: 1,
    marginLeft: -1,
  },
});
