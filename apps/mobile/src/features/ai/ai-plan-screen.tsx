import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AiNotConfiguredError, InvalidAiProposalError } from '@/local-data/ai/model';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { ProposalCard } from '@/features/planning/proposal-card';
import { getPlanningCopy } from '@/features/planning/copy';
import type { PlanProposalDto } from '@/features/planning/types';
import { useApplyPlanProposal, usePlanningToday, useRejectPlanProposal } from '@/features/planning/use-planning';
import { localDateToday } from '@/lib/date';
import { errorMessage, useTranslation } from '@/lib/i18n';
import { useLocaleStore } from '@/store/locale';
import { spacing } from '@/theme/spacing';
import { useNaturalLanguagePlan } from './use-ai';

type PlanMode = 'DAY' | 'WEEK';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function AiPlanScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string | string[]; horizonDays?: string | string[] }>();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const requestedDate = firstParam(params.date);
  const planningToday = usePlanningToday();
  const date = requestedDate ?? planningToday.data ?? localDateToday();
  const initialHorizon = firstParam(params.horizonDays) === '7' ? 7 : 1;
  const [mode, setMode] = useState<PlanMode>(initialHorizon === 7 ? 'WEEK' : 'DAY');
  const [text, setText] = useState('');
  const [interpretation, setInterpretation] = useState<string | null>(null);
  const [proposals, setProposals] = useState<PlanProposalDto[]>([]);
  const [requestError, setRequestError] = useState<string | null>(null);
  const propose = useNaturalLanguagePlan();
  const applyProposal = useApplyPlanProposal();
  const rejectProposal = useRejectPlanProposal();

  if (!requestedDate && planningToday.isPending) {
    return <LoadingView text={copy.buildingProposal} />;
  }
  if (!requestedDate && planningToday.isError) {
    return (
      <ErrorView
        message={planningToday.error instanceof Error ? errorMessage(planningToday.error) : copy.planningFailed}
        onRetry={() => void planningToday.refetch()}
      />
    );
  }

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setRequestError(null);
    setInterpretation(null);
    setProposals([]);
    propose.mutate(
      { text: trimmed, date, horizonDays: mode === 'WEEK' ? 7 : 1 },
      {
        onSuccess: (response) => {
          setInterpretation(response.interpretation);
          setProposals(response.proposals);
        },
        onError: (error) => {
          setRequestError(
            error instanceof InvalidAiProposalError
              ? copy.aiPlanNoMatch
              : errorMessage(error),
          );
        },
      },
    );
  };

  const removeProposal = (proposalId: string) => {
    setProposals((current) => current.filter((item) => item.id !== proposalId));
  };

  return (
    <Screen>
      <ScrollView
        testID="ai-plan-scroll"
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <ThemedText variant="caption" color="accentPrimary">{copy.aiPlanning}</ThemedText>
          <ThemedText variant="title">{copy.whatShouldPpsPlan}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{copy.aiPlanSafety}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{copy.aiPlanNetworkNotice}</ThemedText>
        </View>

        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[{ value: 'DAY', label: copy.dayView }, { value: 'WEEK', label: copy.weekView }]}
          testID="ai-plan-horizon"
        />
        <TextField
          label={copy.describePlan}
          value={text}
          onChangeText={setText}
          placeholder={copy.aiPlanPlaceholder}
          multiline
          numberOfLines={4}
          testID="ai-plan-input"
        />
        <View style={styles.actions}>
          <Button
            title={copy.createProposal}
            onPress={submit}
            loading={propose.isPending}
            disabled={!text.trim()}
            testID="ai-plan-submit"
          />
          <Button title={copy.cancel} variant="ghost" onPress={() => router.back()} />
        </View>

        {propose.isPending ? <LoadingView text={copy.buildingProposal} /> : null}
        {requestError ? (
          <ErrorView
            message={requestError}
            onRetry={propose.error instanceof AiNotConfiguredError ? undefined : submit}
          />
        ) : null}

        {interpretation ? (
          <View style={styles.summary} testID="ai-plan-interpretation">
            <ThemedText variant="subtitle">{copy.understoodRequest}</ThemedText>
            <ThemedText variant="body" color="textSecondary">{interpretation}</ThemedText>
          </View>
        ) : null}

        {proposals.map((proposal) => (
          <ProposalCard
            key={proposal.id}
            proposal={proposal}
            applying={applyProposal.isPending}
            rejecting={rejectProposal.isPending}
            error={applyProposal.isError && applyProposal.error instanceof Error ? applyProposal.error : null}
            onApply={(input) => applyProposal.mutate({ proposal, input }, {
              onSuccess: () => removeProposal(proposal.id),
            })}
            onReject={() => rejectProposal.mutate(proposal, {
              onSuccess: () => removeProposal(proposal.id),
            })}
          />
        ))}

        {interpretation && proposals.length === 0 && !propose.isPending ? (
          <View style={styles.summary} testID="ai-plan-finished">
            <ThemedText variant="subtitle">{copy.planHandled}</ThemedText>
            <Button title={copy.doneEditing} onPress={() => router.back()} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm2, paddingBottom: spacing.lg },
  header: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  summary: { gap: spacing.xs },
});
