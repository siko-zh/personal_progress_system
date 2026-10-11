import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { z } from 'zod';

import { CompletionMoment } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useAbandonSession, useCompleteSession } from './use-today';
import type { WorkSessionDto } from './types';

const resultSchema = z.object({
  result: z.string().trim().max(2000, 'Keep it under 2000 characters').optional(),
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
  const { sessionId, taskId, sessionTitle, habitTitle, taskTitle, goalTitle, durationLabel } =
    useLocalSearchParams<{
      sessionId: string;
      taskId?: string;
      sessionTitle?: string;
      habitTitle?: string;
      taskTitle?: string;
      goalTitle?: string;
      durationLabel?: string;
    }>();
  const completeSession = useCompleteSession();
  const abandonSession = useAbandonSession();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<WorkSessionDto | null>(null);
  const [completeTask, setCompleteTask] = useState(false);
  const { control, handleSubmit } = useForm<ResultForm>({
    resolver: zodResolver(resultSchema),
    defaultValues: { result: '' },
  });
  const busy = completeSession.isPending || abandonSession.isPending;
  const target = sessionTitle ?? habitTitle ?? taskTitle ?? null;

  const onSave = (values: ResultForm) => {
    if (!sessionId) return;
    setServerError(null);
    completeSession.mutate(
      { sessionId, resultNote: values.result || undefined, completeTask },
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
      onSuccess: () => router.back(),
      onError: (error) =>
        setServerError(error instanceof Error ? errorMessage(error) : t("Discard failed")),
    });
  };

  if (saved) {
    const savedTarget = sessionTitle ?? habitTitle ?? taskTitle ?? t("Focused session");
    const savedDuration = formatDuration(saved.durationMinutes);
    return (
      <Screen>
        <CompletionMoment
          durationLabel={savedDuration}
          targetTitle={savedTarget}
          goalTitle={goalTitle}
          resultNote={saved.resultNote}
          contributionLines={[t("+{{0}} contributed", savedDuration)]}
          testID="session-saved-moment">
          <Button
            title={t("Back to Today")}
            onPress={() => router.back()}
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
        <ThemedText variant="section" color="accentPrimary">{t("Finish session")}</ThemedText>
        {target ? (
          <View
            style={[
              styles.summary,
              {
                backgroundColor: theme.colors.accentFaint,
                borderColor: theme.colors.accentBorder,
                borderRadius: theme.radius.xl,
              },
            ]}>
            {durationLabel ? (
              <ThemedText variant="hero" color="accentPrimary" testID="session-duration">
                {durationLabel}
              </ThemedText>
            ) : null}
            <ThemedText variant="feature" testID="session-target">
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
          <ThemedText variant="feature">{t("What did you accomplish?")}</ThemedText>
        )}

        <View style={styles.resultBlock}>
          <ThemedText variant="subtitle">{t("Give the effort a result")}</ThemedText>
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
          <Button
            title={t("Discard session")}
            variant="ghost"
            onPress={onDiscard}
            loading={abandonSession.isPending}
            disabled={busy}
            testID="session-discard"
            fullWidth
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, gap: spacing.md },
  summary: { gap: spacing.sm, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth },
  destination: { gap: spacing.sm, paddingTop: spacing.sm },
  destinationLine: { width: 40, height: 2, borderRadius: 1 },
  resultBlock: { gap: spacing.sm },
  completeTask: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  actions: { gap: spacing.sm, marginTop: 'auto' },
});
