import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { spacing } from '@/theme/spacing';
import { useAllHabits, useAllTasks, useLogWork } from './use-tracking';
import { logWorkSchema, type LogWorkForm } from './validation';

function OptionRow({
  title,
  meta,
  selected,
  onSelect,
  testID,
}: {
  title: string;
  meta?: string | null;
  selected: boolean;
  onSelect: () => void;
  testID: string;
}) {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={styles.optionRow}>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        color={selected ? theme.colors.accentPrimary : theme.colors.textSecondary}
      />
      <View style={styles.optionInfo}>
        <ThemedText variant="body">{title}</ThemedText>
        {meta ? (
          <ThemedText variant="small" color="textSecondary">
            {meta}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

export function LogWorkScreen() {
  const router = useRouter();
  const habits = useAllHabits();
  const tasks = useAllTasks();
  const logWork = useLogWork();
  const [serverError, setServerError] = useState<string | null>(null);
  const [habitId, setHabitId] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LogWorkForm>({
    resolver: zodResolver(logWorkSchema),
    defaultValues: { durationMinutes: '45', result: '' },
  });

  if (habits.isPending || tasks.isPending) {
    return (
      <Screen>
        <LoadingView text="Loading options…" />
      </Screen>
    );
  }

  const loadError = habits.error ?? tasks.error;
  if (loadError) {
    return (
      <Screen>
        <ErrorView
          message={loadError instanceof Error ? loadError.message : 'Request failed'}
          onRetry={() => {
            void habits.refetch();
            void tasks.refetch();
          }}
        />
      </Screen>
    );
  }

  const onSave = (values: LogWorkForm) => {
    setServerError(null);
    logWork.mutate(
      {
        habitId: habitId ?? undefined,
        taskId: taskId ?? undefined,
        durationMinutes: Number(values.durationMinutes),
        resultNote: values.result || undefined,
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => setServerError(error instanceof Error ? error.message : 'Save failed'),
      },
    );
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>Log work</SectionLabel>
        <ThemedText variant="title">What did you work on?</ThemedText>

        <SectionLabel>Habit</SectionLabel>
        {(habits.data ?? []).length === 0 ? (
          <ThemedText variant="small" color="textSecondary">
            No active habits
          </ThemedText>
        ) : (
          (habits.data ?? []).map((habit) => (
            <OptionRow
              key={habit.id}
              title={habit.title}
              meta={
                habit.normalTarget
                  ? `${habit.normalTarget}m${habit.minimumTarget ? ` · min ${habit.minimumTarget}m` : ''}`
                  : null
              }
              selected={habitId === habit.id}
              onSelect={() => setHabitId(habitId === habit.id ? null : habit.id)}
              testID={`log-habit-${habit.id}`}
            />
          ))
        )}

        <SectionLabel>Task</SectionLabel>
        {(tasks.data ?? []).length === 0 ? (
          <ThemedText variant="small" color="textSecondary">
            No tasks
          </ThemedText>
        ) : (
          (tasks.data ?? []).map((task) => (
            <OptionRow
              key={task.id}
              title={task.title}
              meta={task.estimatedMinutes ? `${task.estimatedMinutes}m` : null}
              selected={taskId === task.id}
              onSelect={() => setTaskId(taskId === task.id ? null : task.id)}
              testID={`log-task-${task.id}`}
            />
          ))
        )}

        <Controller
          control={control}
          name="durationMinutes"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Duration (minutes)"
              value={value}
              onChangeText={onChange}
              placeholder="45"
              keyboardType="numeric"
              error={errors.durationMinutes?.message}
              testID="log-duration"
            />
          )}
        />
        <Controller
          control={control}
          name="result"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Result (optional)"
              value={value ?? ''}
              onChangeText={onChange}
              placeholder="Implemented JWT authentication"
              error={errors.result?.message}
              testID="log-result"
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
          onPress={handleSubmit(onSave)}
          loading={logWork.isPending}
          testID="log-save"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm2,
    paddingBottom: spacing.md,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    paddingVertical: spacing.sm,
  },
  optionInfo: {
    flex: 1,
    gap: spacing.xs,
  },
});
