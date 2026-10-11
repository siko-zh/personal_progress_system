import { t, useTranslation, enumLabel, errorMessage } from '@/lib/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { hapticCommit } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import type { LocalSkipReason } from '@/local-data/tracking';
import { useReopenTask, useSkipReasons, useSkipTask, useTask } from './use-goals';

export function SkipTaskScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const task = useTask(taskId ?? null);
  const reasons = useSkipReasons();
  const skipTask = useSkipTask();
  const reopenTask = useReopenTask();
  const theme = useTheme();
  const [reason, setReason] = useState<LocalSkipReason | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  if (task.isPending || reasons.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading…")} />
      </Screen>
    );
  }

  const loadError = task.error ?? reasons.error;
  if (loadError || !task.data) {
    return (
      <Screen>
        <ErrorView
          message={loadError instanceof Error ? errorMessage(loadError) : t("Request failed")}
          onRetry={() => {
            void task.refetch();
            void reasons.refetch();
          }}
        />
      </Screen>
    );
  }

  const skipped = task.data.status === 'SKIPPED';
  const busy = skipTask.isPending || reopenTask.isPending;

  const onConfirm = () => {
    if (!taskId || !reason) return;
    setServerError(null);
    skipTask.mutate(
      { taskId, skipReason: reason },
      {
        onSuccess: () => {
          void hapticCommit();
          router.back();
        },
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Skip failed")),
      },
    );
  };

  const onReopen = () => {
    if (!taskId) return;
    setServerError(null);
    reopenTask.mutate(taskId, {
      onSuccess: () => router.back(),
      onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Reopen failed")),
    });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>{skipped ? t("Skipped") : t("Skip task")}</SectionLabel>
        <ThemedText variant="title">{task.data.title}</ThemedText>

        <ThemedText variant="body">{t("Skipped today. Your previous progress is still intact. Momentum may dip slightly, but you can restore the pace tomorrow.")}</ThemedText>

        {skipped ? (
          <View style={styles.group}>
            {task.data.skipReason ? (
              <ThemedText variant="small" color="textSecondary">{t("Reason:")}{" "}{enumLabel(task.data.skipReason)}
              </ThemedText>
            ) : null}
            {serverError ? (
              <ThemedText variant="small" color="statusError">
                {serverError}
              </ThemedText>
            ) : null}
            <Button
              title={t("Reopen task")}
              onPress={onReopen}
              loading={reopenTask.isPending}
              testID="task-reopen"
            />
          </View>
        ) : (
          <View style={styles.group}>
            {(reasons.data ?? []).map((option) => {
              const selected = reason === option.code;
              return (
                <Pressable
                  key={option.code}
                  testID={`skip-reason-${option.code}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() => setReason(option.code)}
                  style={styles.reasonRow}>
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={selected ? theme.colors.accentPrimary : theme.colors.textSecondary}
                  />
                  <ThemedText variant="body">{enumLabel(option.code, option.label)}</ThemedText>
                </Pressable>
              );
            })}
            {serverError ? (
              <ThemedText variant="small" color="statusError">
                {serverError}
              </ThemedText>
            ) : null}
            <Button
              title={t("Confirm skip")}
              onPress={onConfirm}
              loading={skipTask.isPending}
              disabled={!reason || busy}
              testID="task-skip-confirm"
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm2,
    paddingBottom: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: 48,
    paddingVertical: spacing.sm,
  },
});
