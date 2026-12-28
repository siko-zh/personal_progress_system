import { t, useTranslation } from '@/lib/i18n';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cardSurface } from '@/components/ui/tactile';

export type SessionTimerProps = {
  /** live HH:MM:SS */
  elapsedLabel: string;
  /** habit / task name */
  targetTitle: string;
  goalTitle?: string | null;
  /** e.g. 60 for a 60-minute planned session */
  plannedMinutes?: number | null;
  /** 0..1 elapsed/planned */
  ratio?: number;
  eyebrow?: string;
  clockCaption?: string;
  cycleLabel?: string;
  actions?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const RING_SIZE = 220;
const RING_WIDTH = 14;
const RING_RADIUS = (RING_SIZE - RING_WIDTH) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Thick dial; a timer without a plan shows only the calm track. */
function TimerRing({ ratio, testID }: { ratio: number | null; testID?: string }) {
  const theme = useTheme();
  const target = ratio ?? 0;
  const progress = useSharedValue(target);
  useEffect(() => {
    progress.set(
      withTiming(target, { duration: 900, easing: Easing.linear, reduceMotion: ReduceMotion.System }),
    );
  }, [target, progress]);
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_LENGTH * (1 - progress.get()),
  }));
  const circle = { cx: RING_SIZE / 2, cy: RING_SIZE / 2, r: RING_RADIUS, strokeWidth: RING_WIDTH, fill: 'none' };

  return (
    <View
      testID={testID}
      style={styles.ring}
      {...(ratio == null
        ? {}
        : {
            accessible: true,
            accessibilityRole: 'progressbar' as const,
            accessibilityLabel: t('Progress'),
            accessibilityValue: { min: 0, max: 100, now: Math.round(ratio * 100) },
          })}>
      <Svg width={RING_SIZE} height={RING_SIZE}>
        <Circle {...circle} stroke={theme.colors.progressTrack} />
        {target > 0 ? (
          <AnimatedCircle
            {...circle}
            stroke={target >= 1 ? theme.colors.successFill : theme.colors.accentPrimary}
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            animatedProps={animatedProps}
            rotation={-90}
            origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
          />
        ) : null}
      </Svg>
    </View>
  );
}

/**
 * Focused session state — immersive, not a stopwatch widget.
 * Huge clock, habit → goal, planned target, energy toward target.
 */
export function SessionTimer({
  elapsedLabel,
  targetTitle,
  goalTitle,
  plannedMinutes,
  ratio,
  eyebrow,
  clockCaption,
  cycleLabel,
  actions,
  testID,
  style,
}: SessionTimerProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const clamped = ratio == null ? null : Math.min(1, Math.max(0, ratio));

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        cardSurface(theme),
        { padding: theme.spacing.xl },
        style,
      ]}>
      <View style={styles.context}>
        <ThemedText variant="micro" color="accentPrimary">{eyebrow ?? t("In session")}</ThemedText>
        <ThemedText variant="title" numberOfLines={2} style={styles.centerText} testID={testID ? `${testID}-title` : undefined}>
          {targetTitle}
        </ThemedText>
        {goalTitle ? (
          <View style={styles.goalConnection}>
            <View style={[styles.goalLine, { backgroundColor: theme.colors.accentBorder }]} />
            <ThemedText variant="small" color="textSecondary" numberOfLines={2}>{t("Builds toward")}{" "}{goalTitle}
            </ThemedText>
          </View>
        ) : null}
      </View>

      <View style={styles.dialWrap}>
        <TimerRing ratio={clamped} testID={testID ? `${testID}-ring` : undefined} />

        <View style={styles.clockBlock}>
          <ThemedText
            variant="metric"
            testID={testID ? `${testID}-elapsed` : undefined}
            style={styles.clock}>
            {elapsedLabel}
          </ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {clockCaption ??
              (plannedMinutes != null
                ? t("Planned · {{0}} min", plannedMinutes)
                : t("Recording effort"))}
          </ThemedText>
          {cycleLabel ? (
            <ThemedText variant="caption" color="textTertiary">
              {cycleLabel}
            </ThemedText>
          ) : null}
        </View>
      </View>

      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 20,
    alignSelf: 'stretch',
    alignItems: 'stretch',
  },
  centerText: { textAlign: 'center' },
  context: {
    gap: 4,
    alignItems: 'center',
  },
  goalConnection: {
    alignItems: 'center',
    gap: 6,
    maxWidth: 260,
  },
  goalLine: {
    width: 1,
    height: 16,
  },
  dialWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 220,
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
  },
  clockBlock: {
    gap: 4,
    alignItems: 'center',
    zIndex: 1,
  },
  clock: {
    fontSize: 36,
    lineHeight: 42,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    gap: 8,
    alignSelf: 'stretch',
  },
});
