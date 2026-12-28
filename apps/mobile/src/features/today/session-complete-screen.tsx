import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { z } from 'zod';

import { CompletionMoment } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useWeeklyReport } from '@/features/analytics/use-analytics';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess } from '@/lib/haptics';
import { edgeShadow, spacing } from '@/theme/spacing';
import { habitProgressLabel } from './habit-progress';
import { useAbandonSession, useCompleteSession, useTodayDashboard } from './use-today';
import type { WorkSessionDto } from './types';

const resultSchema = z.object({
  result: z.string().trim().max(2000, 'Keep it under 2000 characters').optional(),
  // Empty keeps the measured time; only a correction the person opened is sent.
  duration: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d+$/.test(value), 'Enter a whole number')
    .refine(
      (value) => value === '' || (Number(value) >= 1 && Number(value) <= 1440),
      'Between 1 and 1440',
    ),
});

type ResultForm = z.infer<typeof resultSchema>;

function formatDuration(minutes: number | null | undefined): string {
  if (minutes == null) return t("Recorded effort");
  if (minutes < 60) return t("{{0}} min", minutes);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? t("{{0}} h", hours) : t("{{0}} h {{1}} min", hours, rest);
}

export function SessionCompleteScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const {
    sessionId,
    taskId,
    sessionTitle,
    habitTitle,
    taskTitle,
    goalTitle,
    durationLabel,
    focusedMinutes,
  } = useLocalSearchParams<{
      sessionId: string;
      taskId?: string;
      sessionTitle?: string;
      habitTitle?: string;
      taskTitle?: string;
      goalTitle?: string;
      durationLabel?: string;
      focusedMinutes?: string;
    }>();
  const completeSession = useCompleteSession();
  const dashboard = useTodayDashboard();
  const abandonSession = useAbandonSession();
  const weekly = useWeeklyReport(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<WorkSessionDto | null>(null);
  const [completeTask, setCompleteTask] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [correctingDuration, setCorrectingDuration] = useState(false);
  const initialDuration = (() => {
    if (!focusedMinutes) return '';
    const parsed = Number(focusedMinutes);
    if (!Number.isFinite(parsed) || parsed <= 0) return '';
    return String(Math.min(1440, Math.max(1, Math.floor(parsed))));
  })();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResultForm>({
    resolver: zodResolver(resultSchema),
    defaultValues: { result: '', duration: initialDuration },
  });
  const busy = completeSession.isPending || abandonSession.isPending;
  const target = sessionTitle ?? habitTitle ?? taskTitle ?? null;
  // The finished session no longer has a running timer screen to go back to.
  const goToToday = () => router.dismissTo('/' as Href);

  const onSave = (values: ResultForm) => {
    if (!sessionId) return;
    setServerError(null);
    const corrected = correctingDuration && values.duration ? Number(values.duration) : undefined;
    completeSession.mutate(
      {
        sessionId,
        resultNote: values.result || undefined,
        completeTask,
        ...(corrected !== undefined ? { durationMinutes: corrected } : {}),
      },
      {
        onSuccess: (session) => {
          void hapticSuccess();
          setSaved(session);
        },
        onError: (error) =>
          setServerError(error instanceof Error ? errorMessage(error) : t("Save failed")),
      },
    );
  };

  const onDiscard = () => {
    if (!sessionId) return;
    setServerError(null);
    abandonSession.mutate(sessionId, {
      onSuccess: goToToday,
      onError: (error) =>
        setServerError(error instanceof Error ? errorMessage(error) : t("Discard failed")),
    });
  };

  if (saved) {
    const savedTarget = sessionTitle ?? habitTitle ?? taskTitle ?? t("Focused session");
    const savedDuration = formatDuration(saved.durationMinutes);
    // Where the habit stands today after this work: "26 / 60 min", "Done".
    const dayHabit = saved.habitId ? dashboard.data?.todayHabits.find((habit) => habit.id === saved.habitId) : undefined;
    // A report from before the save lacks this session; later background refetches keep the fresh one.
    const report = weekly.dataUpdatedAt >= completeSession.submittedAt ? weekly.data : undefined;
    return (
      <Screen>
        <CompletionMoment
          durationLabel={savedDuration}
          durationMinutes={saved.durationMinutes}
          formatDuration={formatDuration}
          week={
            report
              ? {
                  workMinutes: report.totals.workMinutes,
                  sessions: report.totals.sessions,
                  activeDays: report.rhythm.activeDays,
                  activeDayFlags: report.rhythm.activeDayFlags,
                }
              : undefined
          }
          targetTitle={savedTarget}
          goalTitle={goalTitle}
          resultNote={saved.resultNote}
          contributionLines={[t("+{{0}} contributed", savedDuration), ...(dayHabit ? [t("Today: {{0}}", habitProgressLabel(dayHabit))] : [])]}
          testID="session-saved-moment">
          <Button
            title={t("Back to Today")}
            onPress={goToToday}
            testID="session-saved-done"
            fullWidth
          />
        </CompletionMoment>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <ThemedText variant="micro" color="accentPrimary">{t("Finish session")}</ThemedText>
        {target ? (
          <View
            style={[
              styles.summary,
              {
                backgroundColor: theme.colors.accentFaint,
                borderColor: theme.colors.accentBorder,
                borderRadius: theme.radius.lg,
                boxShadow: edgeShadow(theme.colors.accentBorder, theme.edge.card),
              },
            ]}>
            {durationLabel ? (
              <ThemedText variant="metric" color="accentPrimary" testID="session-duration">
                {durationLabel}
              </ThemedText>
            ) : null}
            <ThemedText variant="title" testID="session-target">
              {target}
            </ThemedText>
            {goalTitle ? (
              <View style={styles.destination}>
                <View
                  style={[
                    styles.destinationLine,
                    { backgroundColor: theme.colors.accentBorder },
                  ]}
                />
                <ThemedText
                  variant="small"
                  color="textSecondary"
                  testID="session-contribution">{t("This effort builds")}{" "}{goalTitle}
                </ThemedText>
              </View>
            ) : null}
          </View>
        ) : (
          <ThemedText variant="title">{t("What did you accomplish?")}</ThemedText>
        )}

        {correctingDuration ? (
          <Controller
            control={control}
            name="duration"
            render={({ field: { value, onChange } }) => (
              <DurationPicker
                label={t("Duration (minutes)")}
                value={value}
                onChangeText={onChange}
                min={1}
                max={1440}
                step={5}
                rulerMax={120}
                presets={[15, 25, 30, 45, 60, 90]}
                error={errors.duration?.message}
                testID="session-duration-input"
              />
            )}
          />
        ) : (
          <Button
            title={t("Correct the time")}
            variant="quiet"
            size="sm"
            onPress={() => setCorrectingDuration(true)}
            disabled={busy}
            testID="session-duration-edit"
            style={styles.correct}
          />
        )}

        <View style={styles.resultBlock}>
          <ThemedText variant="headline">{t("Give the effort a result")}</ThemedText>
          <ThemedText variant="small" color="textTertiary">{t("Optional · a short outcome makes your history more meaningful.")}</ThemedText>
          <Controller
            control={control}
            name="result"
            render={({ field: { value, onChange } }) => (
              <TextField
                label={t("Result")}
                value={value ?? ''}
                onChangeText={onChange}
                placeholder={t("Implemented JWT authentication")}
                error={errors.result?.message ? t(errors.result.message) : undefined}
                testID="session-result"
              />
            )}
          />
          {taskId ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={t('Mark linked task complete')}
              accessibilityState={{ checked: completeTask }}
              onPress={() => setCompleteTask((current) => !current)}
              style={styles.completeTask}
              testID="session-complete-task">
              <Ionicons
                name={completeTask ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={completeTask ? theme.colors.statusSuccess : theme.colors.textSecondary}
              />
              <ThemedText variant="body">{t('Mark linked task complete')}</ThemedText>
            </Pressable>
          ) : null}
        </View>

        {serverError ? (
          <ThemedText variant="small" color="statusError">
            {serverError}
          </ThemedText>
        ) : null}

        <View style={styles.actions}>
          <Button
            title={t("Save contribution")}
            onPress={handleSubmit(onSave)}
            loading={completeSession.isPending}
            testID="session-save"
            fullWidth
          />
          {confirmingDiscard ? (
            <View
              style={[
                styles.confirm,
                { borderColor: theme.colors.statusError, borderRadius: theme.radius.md },
              ]}
              testID="session-discard-confirm">
              <ThemedText variant="headline">
                {durationLabel ? t("Delete {{0}} of work?", durationLabel) : t("Delete this session?")}
              </ThemedText>
              <ThemedText variant="small" color="textSecondary">
                {t("It will not count toward your progress. This cannot be undone.")}
              </ThemedText>
              <Button
                title={t("Delete session")}
                variant="danger"
                onPress={onDiscard}
                loading={abandonSession.isPending}
                disabled={busy}
                testID="session-discard-confirm-button"
                fullWidth
              />
              <Button
                title={t("Keep session")}
                variant="ghost"
                onPress={() => setConfirmingDiscard(false)}
                disabled={busy}
                fullWidth
              />
            </View>
          ) : (
            <Button
              title={t("Discard session")}
              variant="dangerGhost"
              onPress={() => setConfirmingDiscard(true)}
              disabled={busy}
              testID="session-discard"
              fullWidth
              style={styles.discard}
            />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, gap: spacing.md, paddingBottom: spacing.sm },
  summary: { gap: spacing.sm, padding: spacing.lg, borderWidth: 2 },
  destination: { gap: spacing.sm, paddingTop: spacing.sm },
  destinationLine: { width: 40, height: 2, borderRadius: 1 },
  resultBlock: { gap: spacing.sm },
  correct: { alignSelf: 'flex-start' },
  completeTask: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  actions: { gap: spacing.sm2, marginTop: 'auto' },
  // Keeps the destructive action out of thumb reach of "Save contribution".
  discard: { marginTop: spacing.lg },
  confirm: { gap: spacing.sm2, padding: spacing.md, borderWidth: 2 },
});
