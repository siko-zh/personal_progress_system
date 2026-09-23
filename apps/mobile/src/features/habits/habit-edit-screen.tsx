import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
import {
  useConfirmChange,
  useProposeChange,
  useRejectChange,
  type ChangeProposalDto,
} from '@/features/ai/use-ai';
import { useHabit, useUpdateHabit } from './use-habits';
import { habitSchema, type HabitForm } from './validation';

function HabitEditForm({ habitId, title, normalTarget, minimumTarget }: {
  habitId: string;
  title: string;
  normalTarget: number | null;
  minimumTarget: number | null;
}) {
  const router = useRouter();
  const updateHabit = useUpdateHabit();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<HabitForm>({
    resolver: zodResolver(habitSchema),
    defaultValues: {
      title,
      normalMinutes: String(normalTarget ?? 60),
      minimumMinutes: String(minimumTarget ?? 20),
    },
  });

  const save = (values: HabitForm, active?: boolean) => {
    setServerError(null);
    updateHabit.mutate(
      {
        habitId,
        payload: {
          title: values.title,
          normalTarget: Number(values.normalMinutes),
          minimumTarget: Number(values.minimumMinutes),
          ...(active === undefined ? {} : { active }),
        },
      },
      {
        onSuccess: () => router.back(),
        onError: (error) =>
          setServerError(error instanceof Error ? error.message : 'Save failed'),
      },
    );
  };

  return (
    <View style={styles.container}>
      <Controller
        control={control}
        name="title"
        render={({ field: { value, onChange } }) => (
          <TextField
            label="Title"
            value={value}
            onChangeText={onChange}
            error={errors.title?.message}
            testID="habit-title"
          />
        )}
      />
      <Controller
        control={control}
        name="normalMinutes"
        render={({ field: { value, onChange } }) => (
          <TextField
            label="Normal day (minutes)"
            value={value}
            onChangeText={onChange}
            keyboardType="numeric"
            error={errors.normalMinutes?.message}
            testID="habit-normal"
          />
        )}
      />
      <Controller
        control={control}
        name="minimumMinutes"
        render={({ field: { value, onChange } }) => (
          <TextField
            label="Minimum day (minutes)"
            value={value}
            onChangeText={onChange}
            keyboardType="numeric"
            error={errors.minimumMinutes?.message}
            testID="habit-minimum"
          />
        )}
      />
      {serverError ? (
        <ThemedText variant="small" color="statusError">
          {serverError}
        </ThemedText>
      ) : null}
      <Button
        title="Save"
        onPress={handleSubmit((values) => save(values))}
        loading={updateHabit.isPending}
        testID="habit-save"
      />
      <Button
        title="Archive habit"
        variant="secondary"
        onPress={handleSubmit((values) => save(values, false))}
        loading={updateHabit.isPending}
        testID="habit-archive"
      />
    </View>
  );
}

export function HabitEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const habit = useHabit(id ?? null);

  if (habit.isPending) {
    return (
      <Screen>
        <LoadingView text="Loading habit…" />
      </Screen>
    );
  }

  if (habit.isError || !habit.data) {
    return (
      <Screen>
        <ErrorView
          message={habit.error instanceof Error ? habit.error.message : 'Request failed'}
          onRetry={() => void habit.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>
        <SectionLabel>Edit habit</SectionLabel>
        <HabitEditForm
          habitId={habit.data.id}
          title={habit.data.title}
          normalTarget={habit.data.normalTarget}
          minimumTarget={habit.data.minimumTarget}
        />
        <NaturalLanguageChange habitId={habit.data.id} />
      </ScrollView>
    </Screen>
  );
}

const changeSchema = z.object({
  text: z.string().trim().min(1, 'Describe the change').max(2000),
});

type ChangeForm = z.infer<typeof changeSchema>;

function NaturalLanguageChange({ habitId }: { habitId: string }) {
  const router = useRouter();
  const propose = useProposeChange();
  const confirm = useConfirmChange();
  const reject = useRejectChange();
  const [proposal, setProposal] = useState<ChangeProposalDto | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<ChangeForm>({
    resolver: zodResolver(changeSchema),
    defaultValues: { text: '' },
  });

  const onPropose = (values: ChangeForm) => {
    setFailure(null);
    setProposal(null);
    propose.mutate(
      { entityId: habitId, text: values.text },
      {
        onSuccess: (response) => setProposal(response),
        onError: (error) =>
          setFailure(error instanceof Error ? error.message : 'Request failed'),
      },
    );
  };

  const onConfirm = () => {
    if (!proposal) return;
    setFailure(null);
    confirm.mutate(proposal.id, {
      onSuccess: () => router.back(),
      onError: (error) => setFailure(error instanceof Error ? error.message : 'Confirm failed'),
    });
  };

  const onReject = () => {
    if (!proposal) return;
    setFailure(null);
    reject.mutate(proposal.id, {
      onSuccess: () => setProposal(null),
      onError: (error) => setFailure(error instanceof Error ? error.message : 'Reject failed'),
    });
  };

  const changedFields = proposal
    ? Object.keys(proposal.requestedChanges ?? {})
    : [];
  const valid = proposal?.validationResult?.valid ?? false;

  return (
    <View style={styles.container}>
      <SectionLabel>Describe change</SectionLabel>
      <Controller
        control={control}
        name="text"
        render={({ field: { value, onChange } }) => (
          <TextField
            label="In your own words"
            value={value}
            onChangeText={onChange}
            placeholder="Make it 90 minutes instead of 60"
            testID="habit-change-input"
          />
        )}
      />
      <Button
        title="Propose change"
        variant="secondary"
        onPress={handleSubmit(onPropose)}
        loading={propose.isPending}
        testID="habit-change-submit"
      />
      {propose.isPending ? <LoadingView text="Understanding the change…" /> : null}
      {failure ? (
        <ThemedText variant="small" color="statusError">
          {failure}
        </ThemedText>
      ) : null}
      {proposal ? (
        <View style={styles.container}>
          {changedFields.map((field) => (
            <ThemedText key={field} variant="body" testID={`change-diff-${field}`}>
              {field}: {String(proposal.beforeSnapshot?.[field] ?? '—')} →{' '}
              {String(proposal.afterSnapshot?.[field] ?? '—')}
            </ThemedText>
          ))}
          {!valid
            ? (proposal.validationResult?.errors ?? []).map((error) => (
                <ThemedText key={error} variant="small" color="statusWarning">
                  {error}
                </ThemedText>
              ))
            : null}
          {valid ? (
            <Button
              title="Confirm change"
              onPress={onConfirm}
              loading={confirm.isPending}
              testID="change-confirm"
            />
          ) : null}
          <Button
            title="Reject"
            variant="ghost"
            onPress={onReject}
            loading={reject.isPending}
            testID="change-reject"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.sm2,
  },
});
