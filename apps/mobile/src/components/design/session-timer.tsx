import { t, useTranslation } from '@/lib/i18n';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ProgressRail } from './progress-rail';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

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

const RING_SEGMENTS = 36;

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
  const over = clamped != null && clamped >= 1;
  const filled = clamped == null ? 0 : Math.round(clamped * RING_SEGMENTS);

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.accentFaint,
          borderColor: theme.colors.accentBorder,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.xl,
          boxShadow: theme.shadow.glow,
        },
        style,
      ]}>
      <View style={styles.context}>
        <ThemedText variant="section" color="accentPrimary">{eyebrow ?? t("In session")}</ThemedText>
        <ThemedText variant="title" numberOfLines={2} testID={testID ? `${testID}-title` : undefined}>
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
        <View style={[styles.dialGlow, { backgroundColor: theme.colors.accentSoft }]} />
        {clamped != null ? (
          <View style={styles.ring} testID={testID ? `${testID}-ring` : undefined}>
            {Array.from({ length: RING_SEGMENTS }, (_, i) => {
              const on = i < filled;
              const angle = (i / RING_SEGMENTS) * 360;
              return (
                <View
                  key={i}
                  style={[
                    styles.tick,
                    {
                      backgroundColor: on
                        ? theme.colors.accentPrimary
                        : theme.colors.progressTrack,
                      opacity: on ? 1 : 0.35,
                      transform: [{ rotate: `${angle}deg` }, { translateY: -96 }],
                    },
                  ]}
                />
              );
            })}
          </View>
        ) : null}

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

      {clamped != null ? (
        <ProgressRail
          ratio={clamped}
          color={over ? 'momentumHigh' : 'accentPrimary'}
          height={10}
          testID={testID ? `${testID}-rail` : undefined}
        />
      ) : null}

      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 20,
    alignSelf: 'stretch',
    alignItems: 'stretch',
    borderWidth: StyleSheet.hairlineWidth,
  },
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
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialGlow: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    opacity: 0.32,
  },
  tick: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  clockBlock: {
    gap: 4,
    alignItems: 'center',
    zIndex: 1,
  },
  clock: {
    letterSpacing: 0.5,
  },
  actions: {
    gap: 8,
    alignSelf: 'stretch',
  },
});
