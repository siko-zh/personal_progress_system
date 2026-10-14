import { t, useTranslation, enumLabel, systemMessage, errorMessage, changeValue } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import {
  useConfirmChange,
  useProposeChange,
  useRejectChange,
  type ChangeProposalDto,
} from '@/features/ai/use-ai';
import { useGoals } from '@/features/goals/use-goals';
import { aiAssistantAvailable } from '@/features/ai/availability';
import { ProposalFields } from '@/features/ai/proposal-fields';
import { useHabit, useHabitEntries, useUpdateHabit } from './use-habits';
import { habitSchema, type HabitForm } from './validation';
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

function entryLine(entry: HabitEntryDto): string {
  const status =
    entry.status === 'DONE' ? t("Done") : entry.status === 'MINIMUM' ? t("Minimum") : t("Skipped");
  const value = entry.value != null ? ` · ${entry.value}` : '';
  const reason = entry.skipReason ? ` · ${enumLabel(entry.skipReason)}` : '';
  return `${entry.localDate} · ${status}${value}${reason}`;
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
  const unit = unitLabel(habit.targetUnit);

  return (
    <View
      style={[
        styles.habitHero,
        {
          backgroundColor: theme.colors.accentFaint,
          borderColor: theme.colors.accentBorder,
          borderRadius: theme.radius.xl,
        },
      ]}>
      <SectionHeading>{t("Habit")}</SectionHeading>
      <ThemedText variant="feature" testID="habit-summary-title">
        {habit.title}
      </ThemedText>
      {goalTitle ? (
        <View style={styles.goalConnection}>
          <View style={[styles.goalLine, { backgroundColor: theme.colors.accentBorder }]} />
          <View>
            <ThemedText variant="caption" color="textTertiary">{t("Builds toward")}</ThemedText>
            <ThemedText variant="body" color="textSecondary" testID="habit-goal">{goalTitle}</ThemedText>
          </View>
        </View>
      ) : (
        <ThemedText variant="small" color="textTertiary">{t("Not in a track yet")}</ThemedText>
      )}

      <View style={styles.accumulated}>
        <ThemedText variant="hero" color="accentPrimary">{totalValue}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{unit}{" "}{t("accumulated in recorded entries")}</ThemedText>
      </View>

      <View style={[styles.targetRow, { borderTopColor: theme.colors.separator }]}>
        <View style={styles.targetMetric}>
          <ThemedText variant="caption" color="textTertiary">{t("Normal target")}</ThemedText>
          <ThemedText variant="subtitle" testID="habit-target">{habit.normalTarget ?? '—'} {unit}</ThemedText>
        </View>
        <View style={styles.targetMetric}>
          <ThemedText variant="caption" color="textTertiary">{t("Minimum step")}</ThemedText>
          <ThemedText variant="subtitle">{habit.minimumTarget ?? '—'} {unit}</ThemedText>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <ThemedText variant="subtitle">{doneCount}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("done")}</ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText variant="subtitle">{minimumCount}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("minimum")}</ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText variant="subtitle">{skipCount}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("skipped")}</ThemedText>
        </View>
      </View>
    </View>
  );
}

function HabitEditForm({ habitId, title, normalTarget, minimumTarget }: {
  habitId: string;
  title: string;
  normalTarget: number | null;
  minimumTarget: number | null;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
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
        render={({ field: { value, onChange } }) => (
          <TextField
            label={t("Title")}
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
            label={t("Normal day (minutes)")}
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
            label={t("Minimum day (minutes)")}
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
        title={t("Save")}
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
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <HabitSummary habit={habit.data} entries={entryList} />

        <View style={styles.historySection}>
          <SectionHeading>{t("Recent history")}</SectionHeading>
          <HistoryStrip entries={entryList} />
          {entryList.length > 0 ? (
            [...entryList].reverse().slice(0, 8).map((entry) => (
              <ThemedText key={entry.id} variant="small" color="textSecondary">
                {entryLine(entry)}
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

        <HabitEditForm
          habitId={habit.data.id}
          title={habit.data.title}
          normalTarget={habit.data.normalTarget}
          minimumTarget={habit.data.minimumTarget}
        />

        {aiAssistantAvailable() ? <NaturalLanguageChange habitId={habit.data.id} /> : null}
      </ScrollView>
    </Screen>
  );
}

const changeSchema = z.object({
  text: z.string().trim().min(1, 'Describe the change').max(2000),
});

type ChangeForm = z.infer<typeof changeSchema>;

function NaturalLanguageChange({ habitId }: { habitId: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const propose = useProposeChange();
  const confirm = useConfirmChange();
  const reject = useRejectChange();
  const [proposal, setProposal] = useState<ChangeProposalDto | null>(null);
  const [editing, setEditing] = useState(false);
  const [changes, setChanges] = useState<Record<string, unknown> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<ChangeForm>({
    resolver: zodResolver(changeSchema),
    defaultValues: { text: '' },
  });

  const onPropose = (values: ChangeForm) => {
    setFailure(null);
    setProposal(null);
    setEditing(false);
    setChanges(null);
    propose.mutate(
      { entityId: habitId, text: values.text },
      {
        onSuccess: (response) => setProposal(response),
        onError: (error) =>
          setFailure(error instanceof Error ? errorMessage(error) : t("Request failed")),
      },
    );
  };

  const onConfirm = () => {
    if (!proposal) return;
    setFailure(null);
    confirm.mutate(changes ? { ...proposal, requestedChanges: changes } : proposal, {
      onSuccess: () => router.back(),
      onError: (error) => setFailure(error instanceof Error ? errorMessage(error) : t("Confirm failed")),
    });
  };

  const onReject = () => {
    if (!proposal) return;
    setFailure(null);
    reject.mutate(proposal, {
      onSuccess: () => setProposal(null),
      onError: (error) => setFailure(error instanceof Error ? errorMessage(error) : t("Reject failed")),
    });
  };

  const changedFields = proposal
    ? Object.keys(proposal.requestedChanges ?? {})
    : [];
  const valid = proposal?.validationResult?.valid ?? false;

  return (
    <Card tone="raised">
      <SectionHeading>{t("Describe change")}</SectionHeading>
      <ThemedText variant="small" color="textSecondary">
        {t('When you submit, your request and the current habit title, targets and recurrence are sent to the configured AI service. History is not sent.')}
      </ThemedText>
      <Controller
        control={control}
        name="text"
        render={({ field: { value, onChange } }) => (
          <TextField
            label={t("In your own words")}
            value={value}
            onChangeText={onChange}
            placeholder={t("Make it 90 minutes instead of 60")}
            testID="habit-change-input"
          />
        )}
      />
      <Button
        title={t("Propose change")}
        variant="secondary"
        onPress={handleSubmit(onPropose)}
        loading={propose.isPending}
        testID="habit-change-submit"
      />
      {propose.isPending ? <LoadingView text={t("Understanding the change…")} /> : null}
      {failure ? (
        <ThemedText variant="small" color="statusError">
          {failure}
        </ThemedText>
      ) : null}
      {proposal ? (
        <View style={styles.list}>
          {changedFields.map((field) => (
            <ThemedText key={field} variant="body" testID={`change-diff-${field}`}>
              {enumLabel(field)}: {changeValue(field, proposal.beforeSnapshot?.[field])} →{' '}
              {changeValue(field, proposal.afterSnapshot?.[field])}
            </ThemedText>
          ))}
          {!valid
            ? (proposal.validationResult?.errors ?? []).map((error) => (
                <ThemedText key={error} variant="small" color="statusWarning">
                  {systemMessage(error)}
                </ThemedText>
              ))
            : null}
          {editing ? <ProposalFields values={changes ?? proposal.requestedChanges} onChange={setChanges} prefix="change-field" /> : null}
          <Button title={t('Edit')} variant="secondary" onPress={() => setEditing(true)} testID="change-edit" />
          {valid || editing ? (
            <Button
              title={t("Confirm change")}
              onPress={onConfirm}
              loading={confirm.isPending}
              testID="change-confirm"
              style={styles.stretch}
            />
          ) : null}
          <Button
            title={t("Reject")}
            variant="ghost"
            onPress={onReject}
            loading={reject.isPending}
            testID="change-reject"
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 24,
    paddingBottom: 48,
  },
  habitHero: {
    gap: 12,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  goalConnection: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalLine: { width: 32, height: 2, borderRadius: 1 },
  accumulated: { gap: 1, paddingVertical: 4 },
  targetRow: { flexDirection: 'row', gap: 24, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  targetMetric: { flex: 1, gap: 2 },
  historySection: { gap: 12 },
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
