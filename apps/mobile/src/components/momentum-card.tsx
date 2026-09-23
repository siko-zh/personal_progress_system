import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { momentumBand } from '@/features/progress/use-momentum';

export type MomentumCardProps = {
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
};

function weekChangeText(change: number): string {
  if (change > 0) return `↑ +${change} this week`;
  if (change < 0) return `↓ ${change} this week`;
  return '→ same as last week';
}

export function MomentumCard({ score, weekChange, streak, trend7d }: MomentumCardProps) {
  const theme = useTheme();
  const band = momentumBand(score);
  const bandColor: 'momentumHigh' | 'momentumMedium' | 'momentumLow' =
    band === 'high' ? 'momentumHigh' : band === 'medium' ? 'momentumMedium' : 'momentumLow';

  return (
    <Card>
      <ThemedText variant="small" color="textSecondary">
        MOMENTUM
      </ThemedText>
      <ThemedText variant="display" color={bandColor} testID="momentum-score">
        {score}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary">
        {weekChangeText(weekChange)}
      </ThemedText>
      <View style={[styles.divider, { backgroundColor: theme.colors.backgroundPrimary }]} />
      <ThemedText variant="small" color="textSecondary">
        Streak: {streak} {streak === 1 ? 'day' : 'days'}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary">
        7-day average: {Math.round(trend7d)}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    marginVertical: 8,
    opacity: 0.6,
  },
});
