import { t, useTranslation, enumLabel, errorMessage, formatMinutes } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { FormScrollView } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { edgeShadow } from '@/theme/spacing';
import { formatLocalDate } from '@/lib/date';
import { useStartSession } from '@/features/today/use-today';
import { useGoals } from '@/features/goals/use-goals';
import { TrackChips } from '@/features/goals/track-chips';
import { useHabit, useHabitEntries, useUpdateHabit } from './use-habits';
import { HabitAdvancedFields, HabitTargetFields } from './habit-settings-fields';
import { habitFieldsFromForm, habitFormFromHabit, habitSchema, type HabitForm } from './validation';
import type { HabitDto, HabitEntryDto } from './types';

function SectionHeading({ children }: { children: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  return <SectionLabel>{children}</SectionLabel>;
}

function unitLabel(unit: string | null): string {
  switch ((unit ?? 'MINUTES').toUpperCase()) {
    case 'MINUTES':
      return t("min");
    case 'HOURS':
      return enumLabel('HOURS');
    case 'TASKS':
      return enumLabel('TASKS');
    case 'TIMES':
      return '×';
    default:
      return (unit ?? t("min")).toLowerCase();
  }
}

function HistoryStrip({ entries }: { entries: HabitEntryDto[] }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const recent = [...entries].slice(-14);

  if (recent.length === 0) {
    return (
      <ThemedText variant="small" color="textTertiary">{t("Your history will grow here after the first done, minimum or skip.")}</ThemedText>
    );
  }

  return (
    <View style={styles.strip} testID="habit-history-strip">
      {recent.map((entry) => {
        const tone =
          entry.status === 'DONE'
            ? 'momentumHigh'
            : entry.status === 'MINIMUM'
              ? 'momentumMedium'
              : 'momentumLow';
        return (
          <View
            key={entry.id}
            testID={`history-${entry.localDate}`}
            accessibilityLabel={`${entry.localDate} ${enumLabel(entry.status)}`}
            style={[
              styles.stripCell,
              {
                backgroundColor:
                  entry.status === 'SKIPPED' ? theme.colors.progressTrack : theme.colors[tone],
                borderRadius: theme.radius.sm,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

/** Minutes read as time («1 ч 5 мин»), other units keep their label («3 ×»). */
function amountOf(value: number, unit: string | null): string {
  return (unit ?? 'MINUTES').toUpperCase() === 'MINUTES' ? formatMinutes(value) : `${value} ${unitLabel(unit)}`;
}

function entryLine(entry: HabitEntryDto, unit: string | null): string {
  const status =
    entry.status === 'DONE' ? t("Done") : entry.status === 'MINIMUM' ? t("Minimum") : t("Skipped");
  const value = entry.value != null ? ` · ${amountOf(entry.value, unit)}` : '';
  const reason = entry.skipReason ? ` · ${enumLabel(entry.skipReason)}` : '';
  return `${formatLocalDate(entry.localDate, { month: 'short' })} · ${status}${value}${reason}`;
}

function HabitSummary({ habit, entries }: { habit: HabitDto; entries: HabitEntryDto[] }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const goals = useGoals();
  const goalTitle =
    habit.goalId == null
      ? null
      : (goals.data ?? []).find((goal) => goal.id === habit.goalId)?.title ?? null;

  const doneCount = entries.filter((entry) => entry.status === 'DONE').length;
  const minimumCount = entries.filter((entry) => entry.status === 'MINIMUM').length;
  const skipCount = entries.filter((entry) => entry.status === 'SKIPPED').length;
  const totalValue = entries.reduce((total, entry) => total + (entry.value ?? 0), 0);
  const measured = habit.measurementType !== 'BOOLEAN' && habit.measurementType !== 'OPTIONAL_RESULT';
  const amount = (value: number | null) => (value == null ? '—' : amountOf(value, habit.targetUnit));

  return (
    <View
      style={[
        styles.habitHero,
        {
          backgroundColor: theme.colors.accentFaint,
          borderColor: theme.colors.accentBorder,
          borderRadius: theme.radius.lg,
          boxShadow: edgeShadow(theme.colors.accentBorder, theme.edge.card),
        },
      ]}>
      <SectionHeading>{t("Habit")}</SectionHeading>
      <ThemedText variant="title" testID="habit-summary-title">
        {habit.title}
      </ThemedText>
      {goalTitle ? (
        <View style={styles.goalConnection}>
          <View style={[styles.goalLine, { backgroundColor: theme.colors.accentBorder }]} />
          <View style={styles.goalCopy}>
            <ThemedText variant="caption" color="textTertiary">{t("Builds toward")}</ThemedText>
            <ThemedText variant="body" color="textSecondary" testID="habit-goal">{goalTitle}</ThemedText>
          </View>
        </View>
      ) : (
        <ThemedText variant="small" color="textTertiary">{t("Not in a track yet")}</ThemedText>
      )}

      {/* Yes/no habits record no amounts, so there is nothing to accumulate or target. */}
      {measured ? (
        <>
          <View style={styles.accumulated}>
            <ThemedText variant="metric" color="accentPrimary">{amountOf(totalValue, habit.targetUnit)}</ThemedText>
            <ThemedText variant="small" color="textSecondary">{t("accumulated in recorded entries")}</ThemedText>
          </View>

          <View style={[styles.targetRow, { borderTopColor: theme.colors.separator }]}>
            <View style={styles.targetMetric}>
              <ThemedText variant="caption" color="textTertiary">{t("Normal target")}</ThemedText>
              <ThemedText variant="headline" testID="habit-target">{amount(habit.normalTarget)}</ThemedText>
            </View>
            <View style={styles.targetMetric}>
              <ThemedText variant="caption" color="textTertiary">{t("Minimum step")}</ThemedText>
              <ThemedText variant="headline">{amount(habit.minimumTarget)}</ThemedText>
            </View>
          </View>
        </>
      ) : null}

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <ThemedText variant="headline">{doneCount}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("done")}</ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText variant="headline">{minimumCount}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("minimum")}</ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText variant="headline">{skipCount}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("skipped")}</ThemedText>
        </View>
      </View>
    </View>
  );
}

const canStartFocus = (habit: HabitDto) =>
  habit.active && habit.measurementType !== 'BOOLEAN' && habit.measurementType !== 'OPTIONAL_RESULT';

/** The page of a habit is also where it is done: a focus session or work logged afterwards. */
function HabitActions({ habit }: { habit: HabitDto }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const startSession = useStartSession();
  if (!canStartFocus(habit)) return null;
  return (
    <View style={styles.actions}>
      <Button
        title={t("Start focus")}
        loading={startSession.isPending}
        onPress={() => startSession.mutate({ habitId: habit.id }, { onSuccess: () => router.push('/session') })}
        fullWidth
        testID="habit-start-focus"
      />
      <Button
        title={t("Log work")}
        variant="secondary"
        onPress={() => router.push({ pathname: '/log', params: { habitId: habit.id } })}
        fullWidth
        testID="habit-log-work"
      />
      {startSession.isError ? (
        <ThemedText variant="small" color="statusError">
          {startSession.error instanceof Error ? errorMessage(startSession.error) : t("Request failed")}
        </ThemedText>
      ) : null}
    </View>
  );
}

function HabitEditForm({ habit }: { habit: HabitDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const updateHabit = useUpdateHabit();
  const [trackId, setTrackId] = useState<string | null>(habit.goalId);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<HabitForm>({
    resolver: zodResolver(habitSchema),
    defaultValues: habitFormFromHabit(habit),
  });

  const save = (values: HabitForm, active?: boolean) => {
    setServerError(null);
    updateHabit.mutate(
      {
        habitId: habit.id,
        payload: {
          title: values.title,
          ...habitFieldsFromForm(values),
          // Moving to another track drops the hidden legacy area of the old one.
          ...(trackId === habit.goalId ? {} : { goalId: trackId, areaId: null }),
          ...(active === undefined ? {} : { active }),
        },
      },
      {
        onSuccess: () => router.back(),
        onError: (error) =>
          setServerError(error instanceof Error ? errorMessage(error) : t("Save failed")),
      },
    );
  };

  return (
    <Card tone="raised">
      <SectionHeading>{t("Adjust")}</SectionHeading>
      <Controller
        control={control}
        name="title"
        render={({ field: { value, onChange, ref } }) => (
          <TextField
            ref={ref}
            label={t("Title")}
            value={value}
            onChangeText={onChange}
            error={errors.title?.message}
            testID="habit-title"
          />
        )}
      />
      <TrackChips value={trackId} onChange={setTrackId} testID="habit-track" />
      <HabitTargetFields control={control} errors={errors} />
      <HabitAdvancedFields control={control} errors={errors} />
      {serverError ? (
        <ThemedText variant="small" color="statusError">
          {serverError}
        </ThemedText>
      ) : null}
      <Button
        title={t("Save")}
        // "Start focus" above is the page's main action when the habit has one.
        variant={canStartFocus(habit) ? 'secondary' : 'primary'}
        onPress={handleSubmit((values) => save(values))}
        loading={updateHabit.isPending}
        testID="habit-save"
        style={styles.stretch}
      />
      <Button
        title={t("Archive habit")}
        variant="secondary"
        onPress={handleSubmit((values) => save(values, false))}
        loading={updateHabit.isPending}
        testID="habit-archive"
      />
    </Card>
  );
}

export function HabitEditScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const habit = useHabit(id ?? null);
  const entries = useHabitEntries(id ?? null);

  if (habit.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading habit…")} />
      </Screen>
    );
  }

  if (habit.isError || !habit.data) {
    return (
      <Screen>
        <ErrorView
          message={habit.error instanceof Error ? errorMessage(habit.error) : t("Request failed")}
          onRetry={() => void habit.refetch()}
        />
      </Screen>
    );
  }

  const entryList = Array.isArray(entries.data) ? entries.data : [];

  return (
    <Screen>
      <FormScrollView contentContainerStyle={styles.list} contentStyle={styles.content}>
        <BackButton />
        <HabitSummary habit={habit.data} entries={entryList} />
        <HabitActions habit={habit.data} />

        <View style={styles.historySection}>
          <SectionHeading>{t("Recent history")}</SectionHeading>
          <HistoryStrip entries={entryList} />
          {entryList.length > 0 ? (
            [...entryList].reverse().slice(0, 8).map((entry) => (
              <ThemedText key={entry.id} variant="small" color="textSecondary">
                {entryLine(entry, habit.data.targetUnit)}
              </ThemedText>
            ))
          ) : (
            <ThemedText variant="small" color="textTertiary">{t("Complete or skip today to start building history.")}</ThemedText>
          )}
        </View>

        <View style={styles.recoveryNote}>
          <SectionHeading>{t("If you skip")}</SectionHeading>
          <ThemedText variant="body" color="textSecondary">{t("History stays intact. Momentum may dip — recovery suggests a small step back.")}</ThemedText>
        </View>

        <HabitEditForm habit={habit.data} />
      </FormScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: 48,
  },
  content: {
    gap: 24,
  },
  habitHero: {
    gap: 12,
    padding: 20,
    borderWidth: 2,
  },
  goalConnection: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalLine: { width: 32, height: 2, borderRadius: 1 },
  goalCopy: { flex: 1 },
  accumulated: { gap: 1, paddingVertical: 4 },
  targetRow: { flexDirection: 'row', gap: 24, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  targetMetric: { flex: 1, gap: 2 },
  historySection: { gap: 12 },
  actions: { gap: 10 },
  recoveryNote: { gap: 6, paddingLeft: 16, borderLeftWidth: 2 },
  card: {
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
  },
  targetBlock: {
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 4,
  },
  stat: {
    gap: 2,
  },
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stripCell: {
    width: 18,
    height: 18,
  },
  stretch: {
    alignSelf: 'stretch',
  },
});
