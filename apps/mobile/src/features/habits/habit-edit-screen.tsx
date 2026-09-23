import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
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
      <View style={styles.container}>
        <SectionLabel>Edit habit</SectionLabel>
        <HabitEditForm
          habitId={habit.data.id}
          title={habit.data.title}
          normalTarget={habit.data.normalTarget}
          minimumTarget={habit.data.minimumTarget}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.sm2,
  },
});
