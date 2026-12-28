import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { OptionRow } from '@/components/option-row';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetScreen } from '@/components/ui/sheet';
import { StepperField } from '@/components/ui/stepper-field';
import { TextField } from '@/components/ui/text-field';
import { keySurface } from '@/components/ui/tactile';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { useStartSession, type FocusSessionMode } from '@/features/today/use-today';
import { habitTargetMeta } from '@/features/habits/target-label';
import { loggedMinutesDefault } from '@/features/profile/session-defaults';
import { useProfile } from '@/features/profile/use-profile';
import { useAllHabits, useAllTasks } from '@/features/tracking/use-tracking';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection, hapticSuccess } from '@/lib/haptics';
import { errorMessage, t, useTranslation } from '@/lib/i18n';

type NumberField = 'planned' | 'focus' | 'shortBreak' | 'longBreak' | 'cycles';

const POMODORO_PRESETS = [
  { key: 'classic', label: '25 / 5', subtitle: 'Classic', focus: '25', shortBreak: '5', longBreak: '15', cycles: '4' },
  { key: 'deep', label: '50 / 10', subtitle: 'Deep', focus: '50', shortBreak: '10', longBreak: '20', cycles: '3' },
  { key: 'sprint', label: '15 / 3', subtitle: 'Sprint', focus: '15', shortBreak: '3', longBreak: '10', cycles: '4' },
] as const;

function positiveInteger(value: string, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= 1 && number <= max ? number : null;
}

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.trim().length > 0 ? raw : null;
}

export function FocusCreateScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const params = useLocalSearchParams<{ taskId?: string | string[]; habitId?: string | string[] }>();
  const initialTaskId = firstParam(params.taskId);
  const initialHabitId = initialTaskId ? null : firstParam(params.habitId);
  const profile = useProfile();
  // The suggested length is the person's own session length, so the form waits for it.
  if (profile.isPending) {
    return (
      <SheetScreen title={t('Set up focus')} eyebrow={t('Focus session')}>
        <LoadingView text={t('Loading options…')} />
      </SheetScreen>
    );
  }
  return (
    <FocusCreateForm
      defaultPlanned={String(loggedMinutesDefault(profile.data))}
      initialTaskId={initialTaskId}
      initialHabitId={initialHabitId}
    />
  );
}

function FocusCreateForm({
  defaultPlanned,
  initialTaskId,
  initialHabitId,
}: {
  defaultPlanned: string;
  initialTaskId: string | null;
  initialHabitId: string | null;
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const tasks = useAllTasks();
  const habits = useAllHabits();
  const start = useStartSession();
  const [mode, setMode] = useState<FocusSessionMode>('SIMPLE');
  const [title, setTitle] = useState('');
  const [taskId, setTaskId] = useState<string | null>(initialTaskId);
  const [habitId, setHabitId] = useState<string | null>(initialHabitId);
  const [values, setValues] = useState<Record<NumberField, string>>({
    planned: defaultPlanned,
    focus: '25',
    shortBreak: '5',
    longBreak: '15',
    cycles: '4',
  });
  const [validationError, setValidationError] = useState<string | null>(null);

  if (tasks.isPending || habits.isPending) {
    return (
      <SheetScreen title={t('Set up focus')} eyebrow={t('Focus session')}>
        <LoadingView text={t('Loading options…')} />
      </SheetScreen>
    );
  }

  const loadError = tasks.error ?? habits.error;
  if (loadError) {
    return (
      <SheetScreen title={t('Set up focus')} eyebrow={t('Focus session')}>
        <ErrorView
          message={loadError instanceof Error ? errorMessage(loadError) : t('Request failed')}
          onRetry={() => {
            void tasks.refetch();
            void habits.refetch();
          }}
        />
      </SheetScreen>
    );
  }

  const openTasks = (tasks.data ?? []).filter(
    (task) => task.status !== 'COMPLETED' && task.status !== 'ARCHIVED' && task.status !== 'SKIPPED',
  );
  const selectableHabits = (habits.data ?? []).filter(
    (habit) => habit.measurementType !== 'BOOLEAN',
  );
  const effectiveTaskId = taskId && openTasks.some((task) => task.id === taskId) ? taskId : null;
  const effectiveHabitId =
    !effectiveTaskId && habitId && selectableHabits.some((habit) => habit.id === habitId)
      ? habitId
      : null;

  const update = (field: NumberField, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const begin = () => {
    const plannedMinutes = positiveInteger(values.planned, 1440);
    const focusMinutes = positiveInteger(values.focus, 180);
    const shortBreakMinutes = positiveInteger(values.shortBreak, 60);
    const longBreakMinutes = positiveInteger(values.longBreak, 180);
    const cyclesBeforeLongBreak = positiveInteger(values.cycles, 12);
    if (
      plannedMinutes == null ||
      (mode === 'POMODORO' &&
        [focusMinutes, shortBreakMinutes, longBreakMinutes, cyclesBeforeLongBreak].some(
          (value) => value == null,
        ))
    ) {
      setValidationError(t('Enter valid focus durations'));
      return;
    }
    setValidationError(null);
    start.mutate(
      {
        taskId: effectiveTaskId ?? undefined,
        habitId: effectiveHabitId ?? undefined,
        title: title.trim() || undefined,
        mode,
        plannedMinutes,
        ...(mode === 'POMODORO'
          ? {
              focusMinutes: focusMinutes!,
              shortBreakMinutes: shortBreakMinutes!,
              longBreakMinutes: longBreakMinutes!,
              cyclesBeforeLongBreak: cyclesBeforeLongBreak!,
            }
          : {}),
      },
      {
        onSuccess: () => {
          void hapticSuccess();
          router.replace('/session');
        },
      },
    );
  };

  return (
    <SheetScreen
      eyebrow={t('Focus session')}
      title={t('Set up focus')}
      description={t('Choose a timer and optionally connect the work to an existing action.')}
      keyboardShouldPersistTaps="handled"
      footer={
        <Button
          title={t('Start focus')}
          onPress={begin}
          loading={start.isPending}
          fullWidth
          testID="focus-start"
        />
      }>
      <SegmentedControl
        options={[
          { value: 'SIMPLE', label: t('Simple timer') },
          { value: 'POMODORO', label: t('Pomodoro') },
        ]}
        value={mode}
        onChange={(next) => {
          setMode(next);
          if (next === 'POMODORO' && values.planned === defaultPlanned) update('planned', '25');
        }}
        testID="focus-mode"
      />

      <TextField
        label={t('Title (optional)')}
        placeholder={t('What are you focusing on?')}
        value={title}
        onChangeText={setTitle}
        testID="focus-title"
      />
      <DurationPicker
        label={t('Planned focus minutes')}
        value={values.planned}
        onChangeText={(value) => update('planned', value)}
        min={5}
        max={1440}
        step={5}
        rulerMax={120}
        presets={[15, 25, 30, 45, 60, 90]}
        testID="focus-planned"
      />

      {mode === 'POMODORO' ? (
        <View style={styles.config} testID="pomodoro-config">
          <SectionLabel>{t('Pomodoro defaults')}</SectionLabel>
          <View style={styles.presetRow}>
            {POMODORO_PRESETS.map((preset) => {
              const active =
                values.focus === preset.focus &&
                values.shortBreak === preset.shortBreak &&
                values.longBreak === preset.longBreak &&
                values.cycles === preset.cycles;
              return (
                <Pressable
                  key={preset.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    void hapticSelection();
                    setValues((current) => ({
                      ...current,
                      planned: preset.focus,
                      focus: preset.focus,
                      shortBreak: preset.shortBreak,
                      longBreak: preset.longBreak,
                      cycles: preset.cycles,
                    }));
                  }}
                  testID={`pomodoro-preset-${preset.key}`}
                  style={({ pressed }) => [
                    styles.presetCard,
                    keySurface(theme, pressed, reducedMotion),
                    { borderRadius: theme.radius.md },
                    active && {
                      backgroundColor: theme.colors.accentSoft,
                      borderColor: theme.colors.accentPrimary,
                    },
                  ]}>
                  <ThemedText
                    variant="small"
                    style={[
                      styles.presetTitle,
                      { color: active ? theme.colors.accentPrimary : theme.colors.textPrimary },
                    ]}>
                    {preset.label}
                  </ThemedText>
                  <ThemedText variant="caption" color="textSecondary">
                    {t(preset.subtitle)}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.fieldRow}>
            <View style={styles.field}>
              <StepperField
                label={t('Focus')}
                value={values.focus}
                onChangeText={(value) => update('focus', value)}
                min={5}
                max={180}
                step={5}
                unit={t('min')}
                compact
                testID="focus-block-minutes"
              />
            </View>
            <View style={styles.field}>
              <StepperField
                label={t('Short break')}
                value={values.shortBreak}
                onChangeText={(value) => update('shortBreak', value)}
                min={1}
                max={60}
                step={1}
                unit={t('min')}
                compact
                testID="focus-short-break"
              />
            </View>
          </View>
          <View style={styles.fieldRow}>
            <View style={styles.field}>
              <StepperField
                label={t('Long break')}
                value={values.longBreak}
                onChangeText={(value) => update('longBreak', value)}
                min={5}
                max={180}
                step={5}
                unit={t('min')}
                compact
                testID="focus-long-break"
              />
            </View>
            <View style={styles.field}>
              <StepperField
                label={t('Cycles')}
                value={values.cycles}
                onChangeText={(value) => update('cycles', value)}
                min={1}
                max={12}
                step={1}
                compact
                testID="focus-cycles"
              />
            </View>
          </View>
        </View>
      ) : null}

      <View style={styles.links}>
        <SectionLabel>{t('Related task (optional)')}</SectionLabel>
        {openTasks.map((task) => (
          <OptionRow
            key={task.id}
            title={task.title}
            meta={task.estimatedMinutes ? t('{{0}}m', task.estimatedMinutes) : null}
            selected={effectiveTaskId === task.id}
            onSelect={() => {
              setTaskId(effectiveTaskId === task.id ? null : task.id);
              setHabitId(null);
            }}
            testID={`focus-task-${task.id}`}
          />
        ))}
        <SectionLabel>{t('Related habit (optional)')}</SectionLabel>
        {selectableHabits.map((habit) => (
          <OptionRow
            key={habit.id}
            title={habit.title}
            meta={habitTargetMeta(habit)}
            selected={effectiveHabitId === habit.id}
            onSelect={() => {
              setHabitId(effectiveHabitId === habit.id ? null : habit.id);
              setTaskId(null);
            }}
            testID={`focus-habit-${habit.id}`}
          />
        ))}
      </View>

      {validationError || start.isError ? (
        <ThemedText variant="small" color="statusError" testID="focus-error">
          {validationError ?? errorMessage(start.error)}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  config: { gap: 12 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetCard: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  presetTitle: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  fieldRow: { flexDirection: 'row', gap: 10 },
  field: { flex: 1 },
  links: { gap: 8 },
});
