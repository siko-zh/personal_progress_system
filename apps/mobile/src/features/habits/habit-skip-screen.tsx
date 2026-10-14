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
import { useSkipReasons } from '@/features/goals/use-goals';
import { useStartSession } from '@/features/today/use-today';
import type { LocalSkipReason } from '@/local-data/tracking';
import { useHabit, useLogHabitEntry } from './use-habits';

export function HabitSkipScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const habit = useHabit(id ?? null);
  const reasons = useSkipReasons();
  const logEntry = useLogHabitEntry();
  const startSession = useStartSession();
  const theme = useTheme();
  const [reason, setReason] = useState<LocalSkipReason | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  if (habit.isPending || reasons.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading…")} />
      </Screen>
    );
  }

  const loadError = habit.error ?? reasons.error;
  if (loadError || !habit.data) {
    return (
      <Screen>
        <ErrorView
          message={loadError instanceof Error ? errorMessage(loadError) : t("Request failed")}
          onRetry={() => {
            void habit.refetch();
            void reasons.refetch();
          }}
        />
      </Screen>
    );
  }

  const onConfirm = () => {
    if (!id || !reason) return;
    setServerError(null);
    logEntry.mutate(
      {
        habitId: id,
        status: 'SKIPPED',
        skipReason: reason,
      },
      {
        onSuccess: () => {
          void hapticCommit();
          router.back();
        },
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Skip failed")),
      },
    );
  };

  // §6: a smaller version keeps the pace; offer it before recording a skip.
  const minimumMinutes =
    habit.data.measurementType === 'TIME' ? habit.data.minimumTarget : null;
  const onDoMinimum = () => {
    if (!id || minimumMinutes === null) return;
    setServerError(null);
    startSession.mutate(
      { habitId: id, plannedMinutes: minimumMinutes },
      {
        onSuccess: () => {
          void hapticCommit();
          router.replace('/session');
        },
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Request failed")),
      },
    );
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>{t("Skip habit")}</SectionLabel>
        <ThemedText variant="title">{habit.data.title}</ThemedText>
        <ThemedText variant="body">{t("Skipped today. Your previous progress is still intact. Momentum may dip slightly, but you can restore the pace tomorrow.")}</ThemedText>
        {minimumMinutes !== null ? (
          <Button
            title={t("Do the minimum · {{0}} min", minimumMinutes)}
            variant="secondary"
            onPress={onDoMinimum}
            loading={startSession.isPending}
            disabled={logEntry.isPending}
            testID="habit-skip-do-minimum"
          />
        ) : null}
        <View style={styles.group}>
          {(reasons.data ?? []).map((option) => {
            const selected = reason === option.code;
            return (
              <Pressable
                key={option.code}
                testID={`habit-skip-reason-${option.code}`}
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
            loading={logEntry.isPending}
            disabled={!reason || logEntry.isPending}
            testID="habit-skip-confirm"
          />
        </View>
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
