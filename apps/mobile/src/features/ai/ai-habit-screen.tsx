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
  return `${proposal.frequencyType.toLowerCase().replace(/_/g, ' ')}${times}`;
}

function ProposalView({
  proposal,
  fallbackAreaId,
  onCreated,
}: {
  proposal: HabitProposalDto;
  fallbackAreaId: string | undefined;
  onCreated: () => void;
}) {
  const router = useRouter();
  const createHabit = useCreateHabit();
  const [serverError, setServerError] = useState<string | null>(null);
  const areaId = proposal.areaId ?? fallbackAreaId ?? null;
  const canCreate =
    proposal.measurementType === 'TIME' && proposal.normalTarget !== null && areaId !== null;

  const onCreate = () => {
    if (!canCreate || proposal.normalTarget === null) return;
    setServerError(null);
    createHabit.mutate(
      {
        title: proposal.title,
        areaId: areaId as string,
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
          setServerError(error instanceof Error ? error.message : 'Create failed'),
      },
    );
  };

  const onEdit = () => {
    const params = new URLSearchParams({
      ...(areaId ? { areaId } : {}),
      title: proposal.title,
      ...(proposal.normalTarget !== null ? { normal: String(proposal.normalTarget) } : {}),
      ...(proposal.minimumTarget !== null ? { minimum: String(proposal.minimumTarget) } : {}),
    });
    router.push(`/goals/habits/new?${params.toString()}`);
  };

  return (
    <View style={styles.group}>
      <ThemedText variant="title">{proposal.title}</ThemedText>
      <ThemedText variant="body" color="textSecondary">
        {proposal.normalTarget !== null ? `${proposal.normalTarget} min` : 'Time-based'} ·{' '}
        {frequencyText(proposal)}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary">
        Area: {proposal.areaTitle ?? proposal.suggestedAreaTitle ?? 'not matched'}
      </ThemedText>
      {(proposal.warnings ?? []).map((warning) => (
        <ThemedText key={warning} variant="small" color="statusWarning">
          {warning}
        </ThemedText>
      ))}
      {serverError ? (
        <ThemedText variant="small" color="statusError">
          {serverError}
        </ThemedText>
      ) : null}
      {!canCreate ? (
        <ThemedText variant="small" color="textSecondary">
          Direct creation works for time-based habits with a matched area — otherwise use Edit.
        </ThemedText>
      ) : null}
      <Button
        title="Create plan"
        onPress={onCreate}
        loading={createHabit.isPending}
        disabled={!canCreate}
        testID="proposal-create"
      />
      <Button title="Edit" variant="secondary" onPress={onEdit} testID="proposal-edit" />
    </View>
  );
}

export function AiHabitScreen() {
  const router = useRouter();
  const { areaId } = useLocalSearchParams<{ areaId?: string }>();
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
          setProposalError('Could not understand that yet — try shorter, concrete wording.');
        } else {
          setProposalError(error instanceof Error ? error.message : 'Request failed');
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
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>New habit with AI</SectionLabel>
        <ThemedText variant="title">What do you want to work on?</ThemedText>

        <Controller
          control={control}
          name="text"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Describe it in your own words"
              value={value}
              onChangeText={onChange}
              placeholder="An hour of Spring Boot, three times a week after lunch"
              testID="ai-habit-input"
            />
          )}
        />
        <Button
          title="Propose a plan"
          onPress={handleSubmit(onSubmit)}
          loading={propose.isPending}
          testID="ai-habit-submit"
        />

        {propose.isPending ? (
          <View style={styles.group}>
            <LoadingView text="Understanding your description…" />
          </View>
        ) : null}

        {proposalError ? (
          <ErrorView message={proposalError} onRetry={onRetry} />
        ) : null}

        {proposal && !propose.isPending ? (
          <ProposalView
            proposal={proposal}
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
