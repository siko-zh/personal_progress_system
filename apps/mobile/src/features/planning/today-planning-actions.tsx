import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionRow } from '@/components/ui/action-row';
import { useTheme } from '@/hooks/use-theme';
import { localDateToday } from '@/lib/date';
import { t, useTranslation } from '@/lib/i18n';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { ProposalCard } from './proposal-card';
import type { PlanProposalDto } from './types';
import {
  useApplyPlanProposal,
  useBuildPlan,
  usePlanningCalendar,
  usePlanningToday,
  useRejectPlanProposal,
} from './use-planning';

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
 * Planning actions for today, as rows: ask for free time first, propose
 * slots for habits without one, add a commitment or change availability.
 */
export function TodayPlanningActions() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const localToday = usePlanningToday();
  const today = localToday.data ?? localDateToday();
  const calendar = usePlanningCalendar(today, today);
  const [proposals, setProposals] = useState<PlanProposalDto[]>([]);
  const buildPlan = useBuildPlan();
  const applyProposal = useApplyPlanProposal();
  const rejectProposal = useRejectPlanProposal();

  // The timeline above already reports loading and errors for the same day.
  const data = calendar.data;
  if (localToday.isPending || !data) return null;
  const unscheduledHabits = data.unscheduledHabits;
  const needsAvailability = !data.hasAvailability && unscheduledHabits.length > 0;

  return (
    <View style={styles.list}>
      {needsAvailability ? (
        <View style={styles.notice} testID="planning-needs-availability">
          <ThemedText variant="subtitle">{copy.availabilityFirst}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{copy.availabilityFirstHint}</ThemedText>
        </View>
      ) : null}
      {needsAvailability ? (
        <SecondaryActionRow
          title={copy.setFreeTime}
          icon="time-outline"
          onPress={() => router.push('/ai-availability')}
          testID="planning-set-availability"
        />
      ) : unscheduledHabits.length > 0 ? (
        <SecondaryActionRow
          title={copy.planMyDay}
          description={t('Suggest times for habits that have none today')}
          icon="sparkles-outline"
          disabled={buildPlan.isPending}
          onPress={() =>
            buildPlan.mutate(
              { habitIds: unscheduledHabits.map((habit) => habit.id), date: today, horizonDays: 1 },
              { onSuccess: setProposals },
            )
          }
          testID="plan-my-day"
        />
      ) : null}
      {proposals.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          applying={applyProposal.isPending}
          rejecting={rejectProposal.isPending}
          error={applyProposal.isError && applyProposal.error instanceof Error ? applyProposal.error : null}
          onApply={(input) =>
            applyProposal.mutate(
              { proposal, input },
              { onSuccess: () => setProposals((current) => current.filter((item) => item.id !== proposal.id)) },
            )
          }
          onReject={() =>
            rejectProposal.mutate(proposal, {
              onSuccess: () => setProposals((current) => current.filter((item) => item.id !== proposal.id)),
            })
          }
        />
      ))}
      <SecondaryActionRow
        title={copy.addCommitment}
        description={t('Time that is already taken, like work or classes')}
        icon="calendar-outline"
        onPress={() =>
          router.push({ pathname: '/planner/commitment', params: { date: today } } as unknown as Href)
        }
        testID="planning-add-commitment"
      />
      {needsAvailability ? null : (
        <SecondaryActionRow
          title={copy.setAvailability}
          description={t('When you are usually free to work')}
          icon="options-outline"
          onPress={() => router.push('/ai-availability')}
          testID="planning-availability"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  notice: { gap: 4 },
});
