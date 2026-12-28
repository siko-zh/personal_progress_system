import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionRow } from '@/components/ui/action-row';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { localDateToday } from '@/lib/date';
import { t, useTranslation } from '@/lib/i18n';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { PlanProposalCard } from './proposal-card';
import type { PlanProposalDto } from './types';
import { useBuildPlan, usePlanningCalendar, usePlanningToday } from './use-planning';

/** A secondary action on Today: a quiet row, so the one primary button stays the obvious next step. */
export function SecondaryActionRow({
  title,
  description,
  icon,
  onPress,
  disabled = false,
  testID,
}: {
  title: string;
  description?: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <ActionRow
      title={title}
      description={description}
      accessibilityHint={description}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      leading={<Ionicons name={icon} size={20} color={theme.colors.accentPrimary} />}
      trailing={<Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />}
    />
  );
}

/**
 * The two actions closing Today, side by side: put habits in time (proposals
 * appear below, nothing changes until applied) and log work done without the
 * timer. Without free time, the way to set it comes first.
 */
export function TodayPlanningActions({ onLogWork }: { onLogWork: () => void }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const localToday = usePlanningToday();
  const today = localToday.data ?? localDateToday();
  const calendar = usePlanningCalendar(today, today);
  const [proposals, setProposals] = useState<PlanProposalDto[]>([]);
  const buildPlan = useBuildPlan();

  // Optional rows: Today itself reports loading and errors, these simply wait.
  const data = calendar.data;
  const ready = !localToday.isPending && Boolean(data);
  const unscheduledHabits = data?.unscheduledHabits ?? [];
  const needsAvailability = ready && !data?.hasAvailability && unscheduledHabits.length > 0;
  // With nothing to plan, or no free time yet, «Спланировать день» is not shown at all.
  const canPlan = ready && !needsAvailability && unscheduledHabits.length > 0;
  const iconColor = theme.colors.accentPrimary;

  return (
    <View style={styles.list}>
      {needsAvailability ? (
        <View style={styles.notice} testID="planning-needs-availability">
          <ThemedText variant="headline">{copy.availabilityFirst}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{copy.availabilityFirstHint}</ThemedText>
        </View>
      ) : null}
      {needsAvailability ? (
        <SecondaryActionRow
          title={copy.setFreeTime}
          icon="time-outline"
          onPress={() => router.push('/schedule')}
          testID="planning-set-availability"
        />
      ) : null}
      <View style={styles.buttons}>
        {canPlan ? (
          <View style={styles.button}>
            <Button
              title={copy.planMyDay}
              variant="secondary"
              size="md"
              fullWidth
              style={styles.actionButton}
              icon={<Ionicons name="calendar-outline" size={16} color={iconColor} />}
              disabled={buildPlan.isPending}
              onPress={() =>
                buildPlan.mutate(
                  { habitIds: unscheduledHabits.map((habit) => habit.id), date: today, horizonDays: 1 },
                  { onSuccess: setProposals },
                )
              }
              testID="plan-my-day"
            />
          </View>
        ) : null}
        <View style={styles.button}>
          <Button
            title={t('Log work')}
            variant="secondary"
            size="md"
            fullWidth
            style={styles.actionButton}
            icon={<Ionicons name="create-outline" size={16} color={iconColor} />}
            onPress={onLogWork}
            testID="log-work"
          />
        </View>
      </View>
      {proposals.length > 0 ? (
        // Today's yellow button is the "Now" card's.
        <PlanProposalCard key={proposals.map((proposal) => proposal.id).join()} proposals={proposals} applyVariant="secondary" onClose={() => setProposals([])} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  notice: { gap: 4 },
  buttons: { flexDirection: 'row', gap: 8 },
  // Widths follow the labels, so the longer one keeps its single line at 412.
  button: { flexGrow: 1, flexShrink: 1 },
  // Same height for both when a label wraps on narrow screens.
  actionButton: { flexGrow: 1, paddingHorizontal: 6 },
});
