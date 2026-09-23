import { StyleSheet, View } from 'react-native';

import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { momentumBand } from '@/features/progress/use-momentum';

export type MomentumViewProps = {
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
};

const METER_SEGMENTS = 20;

function weekChangeText(change: number): string {
  if (change > 0) return `↑ +${change} this week`;
  if (change < 0) return `↓ ${change} this week`;
  return '→ same as last week';
}

function paceState(score: number): string {
  const band = momentumBand(score);
  if (band === 'high') return 'Strong';
  if (band === 'medium') return 'Steady';
  return 'Quiet';
}

export function MomentumView({ score, weekChange, streak, trend7d }: MomentumViewProps) {
  const theme = useTheme();
  const band = momentumBand(score);
  const bandColor: 'momentumHigh' | 'momentumMedium' | 'momentumLow' =
    band === 'high' ? 'momentumHigh' : band === 'medium' ? 'momentumMedium' : 'momentumLow';
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const filled = Math.round((clamped / 100) * METER_SEGMENTS);

  return (
    <View style={styles.hero} accessibilityLabel={`Momentum ${score} out of 100`}>
      <ThemedText
        variant="hero"
        color={bandColor}
        testID="momentum-score"
        style={styles.score}>
        {score}
      </ThemedText>
      <SectionLabel>Momentum</SectionLabel>
      <View
        testID="momentum-meter"
        accessibilityLabel={`Pace meter ${filled} of ${METER_SEGMENTS}`}
        style={styles.meter}>
        {Array.from({ length: METER_SEGMENTS }, (_, index) => (
          <View
            key={index}
            style={[
              styles.segment,
              {
                backgroundColor:
                  index < filled ? theme.colors[bandColor] : theme.colors.backgroundSecondary,
                borderRadius: theme.radius.full,
              },
            ]}
          />
        ))}
      </View>
      <ThemedText variant="small" color="textSecondary">
        {weekChangeText(weekChange)}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary">
        Current pace · {paceState(score)}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary">
        Streak: {streak} {streak === 1 ? 'day' : 'days'} · 7-day avg {Math.round(trend7d)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  score: {
    textAlign: 'center',
  },
  meter: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 4,
    marginTop: 12,
    marginBottom: 8,
  },
  segment: {
    flex: 1,
    height: 6,
  },
});
