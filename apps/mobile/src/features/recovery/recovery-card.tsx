import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { hapticCommit } from '@/lib/haptics';
import { useStartSession } from '@/features/today/use-today';
import { spacing } from '@/theme/spacing';
import { humanizeReason, useRecoveryPlan, useRecoveryStatus } from './use-recovery';

export function RecoveryCard() {
  const theme = useTheme();
  const status = useRecoveryStatus();
  const plan = useRecoveryPlan();
  const startSession = useStartSession();

  if (status.isPending || plan.isPending) {
    return null;
  }
  if (status.isError || plan.isError) {
    return null;
  }
  if (!status.data?.active) {
    return null;
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.md,
        },
      ]}>
      <SectionLabel>Recovery mode</SectionLabel>
      <ThemedText variant="subtitle">Let&apos;s rebuild the pace</ThemedText>
      {status.data.reasons.length > 0 ? (
        <ThemedText variant="small" color="textSecondary">
          {status.data.reasons.map(humanizeReason).join(' · ')}
        </ThemedText>
      ) : null}
      {plan.data.items.length === 0 ? (
        <ThemedText variant="small" color="textSecondary">
          No minimum steps right now — log any small session to restart.
        </ThemedText>
      ) : (
        plan.data.items.map((item) => (
          <View key={item.habitId} style={styles.step}>
            <View style={styles.stepInfo}>
              <ThemedText variant="body">{item.title}</ThemedText>
              <ThemedText variant="small" color="textSecondary">
                {item.minutes}m
              </ThemedText>
            </View>
            <Button
              title="Start"
              variant="secondary"
              onPress={() => {
                void hapticCommit();
                startSession.mutate({ habitId: item.habitId });
              }}
              loading={startSession.isPending}
              testID={`start-recovery-${item.habitId}`}
            />
          </View>
        ))
      )}
      {plan.data.items.length > 0 ? (
        <ThemedText variant="small" color="textSecondary">
          {plan.data.totalMinutes}m total
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
  },
  stepInfo: {
    flex: 1,
    gap: spacing.xs,
  },
});
