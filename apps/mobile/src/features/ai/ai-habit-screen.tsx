import { t, useTranslation, enumLabel, systemMessage, errorMessage } from '@/lib/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
import { ApiError } from '@/api/auth';
import { useCreateHabit } from '@/features/habits/use-habits';
import { useHabitProposal, type HabitProposalDto } from './use-ai';

const inputSchema = z.object({
  text: z.string().trim().min(1, 'Describe what you want to work on').max(2000),
});

type InputForm = z.infer<typeof inputSchema>;

function frequencyText(proposal: HabitProposalDto): string {
  const times =
    proposal.frequencyValue && proposal.frequencyValue > 1 ? ` × ${proposal.frequencyValue}` : '';
  return `${enumLabel(proposal.frequencyType)}${times}`;
}

function ProposalView({
  proposal,
  fallbackGoalId,
  fallbackAreaId,
  onCreated,
}: {
  proposal: HabitProposalDto;
  fallbackGoalId: string | undefined;
  fallbackAreaId: string | undefined;
  onCreated: () => void;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const createHabit = useCreateHabit();
  const [serverError, setServerError] = useState<string | null>(null);
  const areaId = proposal.areaId ?? fallbackAreaId ?? null;
  const goalId = fallbackGoalId ?? null;
  const canCreate =
    proposal.measurementType === 'TIME' &&
    proposal.normalTarget !== null &&
    (areaId !== null || goalId !== null);

  const onCreate = () => {
    if (!canCreate || proposal.normalTarget === null) return;
    setServerError(null);
    createHabit.mutate(
      {
        title: proposal.title,
        goalId: goalId ?? undefined,
        areaId: areaId ?? undefined,
        measurementType: 'TIME',
        frequencyType: proposal.frequencyType ?? 'DAILY',
        frequencyConfig:
          proposal.frequencyType === 'TIMES_PER_WEEK' && proposal.frequencyValue
            ? JSON.stringify({ times: proposal.frequencyValue })
            : undefined,
        normalTarget: proposal.normalTarget,
        minimumTarget: proposal.minimumTarget ?? undefined,
        targetUnit: 'MINUTES',
      },
      {
        onSuccess: onCreated,
        onError: (error) =>
          setServerError(error instanceof Error ? errorMessage(error) : t("Create failed")),
      },
    );
  };

  const onEdit = () => {
    const params = new URLSearchParams({
      ...(goalId ? { goalId } : {}),
      ...(areaId ? { areaId } : {}),
      title: proposal.title,
      ...(proposal.normalTarget !== null ? { normal: String(proposal.normalTarget) } : {}),
      ...(proposal.minimumTarget !== null ? { minimum: String(proposal.minimumTarget) } : {}),
    });
    router.push(`/habits/new?${params.toString()}`);
  };

  return (
    <View style={styles.group}>
      <ThemedText variant="title">{proposal.title}</ThemedText>
      <ThemedText variant="body" color="textSecondary">
        {proposal.normalTarget !== null ? t("{{0}} min", proposal.normalTarget) : t("Time-based")} ·{' '}
        {frequencyText(proposal)}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary">{t("Area:")}{" "}{proposal.areaTitle ?? proposal.suggestedAreaTitle ?? t("not matched")}
      </ThemedText>
      {(proposal.warnings ?? []).map((warning) => (
        <ThemedText key={systemMessage(warning)} variant="small" color="statusWarning">
          {systemMessage(warning)}
        </ThemedText>
      ))}
      {serverError ? (
        <ThemedText variant="small" color="statusError">
          {serverError}
        </ThemedText>
      ) : null}
      {!canCreate ? (
        <ThemedText variant="small" color="textSecondary">{t("Direct creation works for time-based habits — otherwise use Edit.")}</ThemedText>
      ) : null}
      <Button
        title={t("Create plan")}
        onPress={onCreate}
        loading={createHabit.isPending}
        disabled={!canCreate}
        testID="proposal-create"
      />
      <Button title={t("Edit")} variant="secondary" onPress={onEdit} testID="proposal-edit" />
    </View>
  );
}

export function AiHabitScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const { goalId, areaId } = useLocalSearchParams<{ goalId?: string; areaId?: string }>();
  const propose = useHabitProposal();
  const [proposal, setProposal] = useState<HabitProposalDto | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<InputForm>({
    resolver: zodResolver(inputSchema),
    defaultValues: { text: '' },
  });

  const onSubmit = (values: InputForm) => {
    setProposalError(null);
    propose.mutate(values.text, {
      onSuccess: (response) => setProposal(response),
      onError: (error) => {
        if (error instanceof ApiError && error.status === 422) {
          setProposalError(t("Could not understand that yet — try shorter, concrete wording."));
        } else {
          setProposalError(error instanceof Error ? errorMessage(error) : t("Request failed"));
        }
      },
    });
  };

  const onRetry = () => {
    setProposal(null);
    setProposalError(null);
    propose.reset();
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <SectionLabel>{t("New habit with AI")}</SectionLabel>
        <ThemedText variant="title">{t("What do you want to work on?")}</ThemedText>

        <Controller
          control={control}
          name="text"
          render={({ field: { value, onChange } }) => (
            <TextField
              label={t("Describe it in your own words")}
              value={value}
              onChangeText={onChange}
              placeholder={t("An hour of Spring Boot, three times a week after lunch")}
              testID="ai-habit-input"
            />
          )}
        />
        <Button
          title={t("Propose a plan")}
          onPress={handleSubmit(onSubmit)}
          loading={propose.isPending}
          testID="ai-habit-submit"
        />

        {propose.isPending ? (
          <View style={styles.group}>
            <LoadingView text={t("Understanding your description…")} />
          </View>
        ) : null}

        {proposalError ? (
          <ErrorView message={proposalError} onRetry={onRetry} />
        ) : null}

        {proposal && !propose.isPending ? (
          <ProposalView
            proposal={proposal}
            fallbackGoalId={goalId}
            fallbackAreaId={areaId}
            onCreated={() => router.back()}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm2,
    paddingBottom: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
});
