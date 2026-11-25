import { currentLocaleTag, t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design';

import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { Screen } from '@/components/ui/screen';
import { SheetScreen } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { OptionRow } from '@/components/option-row';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { TimeField } from '@/components/ui/time-field';
import { ThemedText } from '@/components/themed-text';
import { habitTargetMeta } from '@/features/habits/target-label';
import { loggedMinutesDefault } from '@/features/profile/session-defaults';
import { useProfile } from '@/features/profile/use-profile';
import { hapticSuccess } from '@/lib/haptics';
import { addDays } from '@/local-data/time';
import { spacing } from '@/theme/spacing';
import { useAllHabits, useAllTasks, useLocalToday, useLogWork } from './use-tracking';
import { logWorkSchema, type LogWorkForm } from './validation';

/** Work is usually logged the same week; older days are rare enough to skip a date picker. */
const LOGGABLE_DAYS = 7;

function dayLabel(date: string, offset: number): string {
  if (offset === 0) return t('Today');
  if (offset === 1) return t('Yesterday');
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(currentLocaleTag(), {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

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
  const params = useLocalSearchParams<{ habitId?: string }>();
  const habits = useAllHabits();
  const tasks = useAllTasks();
  const today = useLocalToday();
  const logWork = useLogWork();
  const [serverError, setServerError] = useState<string | null>(null);
  const [habitId, setHabitId] = useState<string | null>(params.habitId ?? null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LogWorkForm>({
    resolver: zodResolver(logWorkSchema),
    defaultValues: { durationMinutes: String(defaultMinutes), result: '', startTime: '' },
  });

  if (habits.isPending || tasks.isPending || today.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading options…")} />
      </Screen>
    );
  }

  const loadError = habits.error ?? tasks.error ?? today.error;
  if (loadError) {
    return (
      <Screen>
        <ErrorView
          message={loadError instanceof Error ? errorMessage(loadError) : t("Request failed")}
          onRetry={() => {
            void habits.refetch();
            void tasks.refetch();
            void today.refetch();
          }}
        />
      </Screen>
    );
  }

  // Minutes make no sense for a yes / no habit; finished tasks take no more work.
  const habitOptions = (habits.data ?? []).filter(
    (habit) => habit.measurementType !== 'BOOLEAN' && habit.measurementType !== 'OPTIONAL_RESULT',
  );
  const selectedHabitId =
    habitId && habitOptions.some((habit) => habit.id === habitId) ? habitId : null;
  const taskOptions = (tasks.data ?? []).filter((task) => task.status === 'TODO' || task.status === 'IN_PROGRESS');
  const todayDate = today.data as string;
  const days = Array.from({ length: LOGGABLE_DAYS }, (_, offset) => addDays(todayDate, -offset));
  const selectedDay = day ?? todayDate;

  const onSave = (values: LogWorkForm) => {
    setServerError(null);
    logWork.mutate(
      {
        habitId: selectedHabitId ?? undefined,
        taskId: taskId ?? undefined,
        localDate: selectedDay,
        durationMinutes: Number(values.durationMinutes),
        resultNote: values.result || undefined,
        startTime: values.startTime || undefined,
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
    <SheetScreen
      eyebrow={t("Log work")}
      title={t("What did you work on?")}
      footer={
        <>
          <Button
            title={t("Save")}
            onPress={handleSubmit(onSave)}
            loading={logWork.isPending}
            fullWidth
            testID="log-save"
          />
          <Button title={t("Cancel")} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      }>
      <SectionLabel>{t("Habit")}</SectionLabel>
      {habitOptions.length === 0 ? (
        <ThemedText variant="small" color="textSecondary">{t("No active habits")}</ThemedText>
      ) : (
        habitOptions.map((habit) => (
          <OptionRow
            key={habit.id}
            title={habit.title}
            meta={habitTargetMeta(habit)}
            selected={habitId === habit.id}
            onSelect={() => setHabitId(habitId === habit.id ? null : habit.id)}
            testID={`log-habit-${habit.id}`}
          />
        ))
      )}

      <SectionLabel>{t("Task")}</SectionLabel>
      {taskOptions.length === 0 ? (
        <ThemedText variant="small" color="textSecondary">{t("No tasks")}</ThemedText>
      ) : (
        taskOptions.map((task) => (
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

      <SectionLabel>{t("Day")}</SectionLabel>
      <View style={styles.days}>
        {days.map((date, offset) => (
          <Chip
            key={date}
            label={dayLabel(date, offset)}
            selected={selectedDay === date}
            tone={selectedDay === date ? 'accent' : 'neutral'}
            onPress={() => setDay(date)}
            testID={`log-day-${date}`}
          />
        ))}
      </View>

      <Controller
        control={control}
        name="durationMinutes"
        render={({ field: { value, onChange, ref } }) => (
          <DurationPicker
            ref={ref}
            label={t("Duration (minutes)")}
            value={value}
            onChangeText={onChange}
            placeholder={String(defaultMinutes)}
            min={1}
            max={1440}
            step={5}
            rulerMax={120}
            presets={[15, 25, 30, 45, 60, 90]}
            error={errors.durationMinutes?.message}
            testID="log-duration"
          />
        )}
      />
      <Controller
        control={control}
        name="startTime"
        render={({ field: { value, onChange } }) => (
          <TimeField
            label={t("Started at (optional)")}
            value={value}
            onChangeText={onChange}
            placeholder={t("HH:mm")}
            hint={t("If empty, the work ends at the current time")}
            optional
            error={errors.startTime?.message}
            testID="log-start"
          />
        )}
      />
      <Controller
        control={control}
        name="result"
        render={({ field: { value, onChange, ref } }) => (
          <TextField
            ref={ref}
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
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
