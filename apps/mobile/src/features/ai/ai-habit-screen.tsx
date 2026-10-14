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
import { AiNotConfiguredError, InvalidAiProposalError } from '@/local-data/ai/model';
import { useCreateHabit } from '@/features/habits/use-habits';
import { useHabitProposal, type HabitProposalDto } from './use-ai';
import { validateHabitProposal } from '@/local-data/ai/proposals';
import { ProposalFields } from './proposal-fields';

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
  onReject,
}: {
  proposal: HabitProposalDto;
  fallbackGoalId: string | undefined;
  fallbackAreaId: string | undefined;
  onCreated: () => void;
  onReject: () => void;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const createHabit = useCreateHabit();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, unknown>>({
    title: proposal.title, measurementType: proposal.measurementType,
    frequencyType: proposal.frequencyType, frequencyValue: proposal.frequencyValue,
    normalTarget: proposal.normalTarget, minimumTarget: proposal.minimumTarget,
  });
  const [serverError, setServerError] = useState<string | null>(null);
  const areaId = proposal.areaId ?? fallbackAreaId ?? null;
  const goalId = fallbackGoalId ?? null;
  const onCreate = () => {
    setServerError(null);
    let validated: HabitProposalDto;
    try {
      validated = validateHabitProposal(JSON.stringify({ intent: {
        title: draft.title, measurementType: draft.measurementType,
        normalTarget: draft.normalTarget, minimumTarget: draft.minimumTarget,
        frequency: { type: draft.frequencyType, value: draft.frequencyValue },
      } }), []);
    } catch (error) {
      setServerError(error instanceof Error ? errorMessage(error) : t('Create failed'));
      return;
    }
    createHabit.mutate(
      {
        title: validated.title,
        goalId: goalId ?? undefined,
        areaId: areaId ?? undefined,
        measurementType: validated.measurementType,
        frequencyType: validated.frequencyType,
        frequencyConfig:
          (validated.frequencyType === 'TIMES_PER_WEEK' ||
            validated.frequencyType === 'TIMES_PER_MONTH') && validated.frequencyValue
            ? JSON.stringify({ times: validated.frequencyValue })
            : undefined,
        normalTarget: validated.normalTarget ?? undefined,
        minimumTarget: validated.minimumTarget ?? undefined,
        targetUnit: validated.targetUnit ?? undefined,
      },
      {
        onSuccess: onCreated,
        onError: (error) =>
          setServerError(error instanceof Error ? errorMessage(error) : t("Create failed")),
      },
    );
  };

  return (
    <View style={styles.group}>
      <ThemedText variant="title">{proposal.title}</ThemedText>
      <ThemedText variant="body" color="textSecondary">
        {proposal.normalTarget !== null ? `${proposal.normalTarget} ${enumLabel(proposal.targetUnit ?? '')}` : enumLabel(proposal.measurementType)} ·{' '}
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
      {editing ? <ProposalFields values={draft} onChange={setDraft} prefix="habit-proposal" /> : null}
      <Button
        title={t("Create plan")}
        onPress={onCreate}
        loading={createHabit.isPending}
        testID="proposal-create"
      />
      <Button title={t("Edit")} variant="secondary" onPress={() => setEditing(true)} testID="proposal-edit" />
      <Button title={t('Reject')} variant="ghost" onPress={onReject} disabled={createHabit.isPending} testID="proposal-reject" />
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
        if (error instanceof InvalidAiProposalError) {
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
        <ThemedText variant="small" color="textSecondary">
          {t("When you submit, this text is sent to the configured AI service. Your local database stays on this device.")}
        </ThemedText>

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
          <ErrorView
            message={proposalError}
            onRetry={propose.error instanceof AiNotConfiguredError ? undefined : onRetry}
          />
        ) : null}

        {proposal && !propose.isPending ? (
          <ProposalView
            key={JSON.stringify(proposal)}
            proposal={proposal}
            fallbackGoalId={goalId}
            fallbackAreaId={areaId}
            onCreated={() => router.back()}
            onReject={() => setProposal(null)}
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
