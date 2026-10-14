import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { OptionRow } from '@/components/option-row';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { loggedMinutesDefault } from '@/features/profile/session-defaults';
import { useProfile } from '@/features/profile/use-profile';
import { hapticSuccess } from '@/lib/haptics';
import { useAllHabits, useAllTasks, useLogWork } from './use-tracking';
import { logWorkSchema, type LogWorkForm } from './validation';

export function LogWorkScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const profile = useProfile();
  // The suggested duration is the person's own session length, so the form waits for it.
  if (profile.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading options…")} />
      </Screen>
    );
  }
  return <LogWorkEntryForm defaultMinutes={loggedMinutesDefault(profile.data)} />;
}

function LogWorkEntryForm({ defaultMinutes }: { defaultMinutes: number }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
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
    defaultValues: { durationMinutes: String(defaultMinutes), result: '' },
  });

  if (habits.isPending || tasks.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading options…")} />
      </Screen>
    );
  }

  const loadError = habits.error ?? tasks.error;
  if (loadError) {
    return (
      <Screen>
        <ErrorView
          message={loadError instanceof Error ? errorMessage(loadError) : t("Request failed")}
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
        onSuccess: () => {
          void hapticSuccess();
          router.back();
        },
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Save failed")),
      },
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <SectionLabel>{t("Log work")}</SectionLabel>
        <ThemedText variant="title">{t("What did you work on?")}</ThemedText>

        <SectionLabel>{t("Habit")}</SectionLabel>
        {(habits.data ?? []).length === 0 ? (
          <ThemedText variant="small" color="textSecondary">{t("No active habits")}</ThemedText>
        ) : (
          (habits.data ?? []).map((habit) => (
            <OptionRow
              key={habit.id}
              title={habit.title}
              meta={
                habit.normalTarget
                  ? `${t("{{0}}m", habit.normalTarget)}${habit.minimumTarget ? t(" · min {{0}}m", habit.minimumTarget) : ''}`
                  : null
              }
              selected={habitId === habit.id}
              onSelect={() => setHabitId(habitId === habit.id ? null : habit.id)}
              testID={`log-habit-${habit.id}`}
            />
          ))
        )}

        <SectionLabel>{t("Task")}</SectionLabel>
        {(tasks.data ?? []).length === 0 ? (
          <ThemedText variant="small" color="textSecondary">{t("No tasks")}</ThemedText>
        ) : (
          (tasks.data ?? []).map((task) => (
            <OptionRow
              key={task.id}
              title={task.title}
              meta={task.estimatedMinutes ? t("{{0}}m", task.estimatedMinutes) : null}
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
              label={t("Duration (minutes)")}
              value={value}
              onChangeText={onChange}
              placeholder={String(defaultMinutes)}
              keyboardType="numeric"
              selectTextOnFocus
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
              label={t("Result (optional)")}
              value={value ?? ''}
              onChangeText={onChange}
              placeholder={t("Implemented JWT authentication")}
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
          title={t("Save")}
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
    gap: 16,
    paddingBottom: 24,
  },
});
