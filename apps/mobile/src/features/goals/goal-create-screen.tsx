import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';

import { TrackColorPicker } from '@/components/design/track-color-picker';
import { WeeklyNormPicker } from '@/components/design/weekly-norm-picker';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { FormScrollView } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess } from '@/lib/haptics';
import { pickDefaultTrackColor, type TrackColorKey } from '@/local-data/track-colors';
import { useCreateGoal, useGoals } from './use-goals';
import { goalSchema, type GoalForm } from './validation';

export function GoalCreateScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const createGoal = useCreateGoal();
  const goals = useGoals();
  const [serverError, setServerError] = useState<string | null>(null);
  const [chosenColor, setChosenColor] = useState<TrackColorKey | null>(null);
  const [weeklyNorm, setWeeklyNorm] = useState<number | null>(null);
  // Until the person picks, the colour the repository would give: first one no active track uses.
  const color =
    chosenColor ?? pickDefaultTrackColor((goals.data ?? []).filter((goal) => goal.status === 'ACTIVE').map((goal) => goal.color));
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<GoalForm>({ resolver: zodResolver(goalSchema), defaultValues: { title: '' } });

  const title = useWatch({ control, name: 'title' });

  const submit = (values: GoalForm, addHabitAfter: boolean) => {
    setServerError(null);
    createGoal.mutate(
      {
        title: values.title,
        description: values.description || undefined,
        color: chosenColor ?? undefined,
        weeklyNorm,
      },
      {
        onSuccess: (created) => {
          void hapticSuccess();
          if (addHabitAfter) {
            const href = `/habits/new?goalId=${encodeURIComponent(created.id)}` as Href;
            if (typeof router.replace === 'function') router.replace(href);
            else router.push(href);
          } else {
            router.back();
          }
        },
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Create failed")),
      },
    );
  };

  return (
    <Screen>
      <FormScrollView
        testID="goal-create-scroll"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        contentStyle={styles.form}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Cancel")}
            hitSlop={6}
            onPress={() => router.back()}
            style={styles.cancelBtn}
            testID="goal-cancel">
            <ThemedText variant="body" color="accentPrimary">
              {t("Cancel")}
            </ThemedText>
          </Pressable>
          <ThemedText variant="headline">{t("New track")}</ThemedText>
          <View style={styles.topBarSpacer} />
        </View>

        <Controller
          control={control}
          name="title"
          render={({ field: { value, onChange, ref } }) => (
            <TextField
              ref={ref}
              label={t("Title")}
              value={value}
              onChangeText={onChange}
              placeholder={t("For example: Java, Diploma, English")}
              hint={t("A long-term direction: “Java Backend”, “English”, “Health”.")}
              error={errors.title?.message}
              testID="goal-title"
            />
          )}
        />

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.backgroundElevated,
              borderColor: theme.colors.separator,
              borderRadius: theme.radius.lg,
            },
          ]}>
          <TrackColorPicker value={color} onChange={setChosenColor} trackName={title} />
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.backgroundElevated,
              borderColor: theme.colors.separator,
              borderRadius: theme.radius.lg,
            },
          ]}>
          <WeeklyNormPicker value={weeklyNorm} onChange={setWeeklyNorm} disabled={createGoal.isPending} />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Add first habit")}
          accessibilityHint={t("Optional, can do later")}
          disabled={createGoal.isPending}
          onPress={handleSubmit((values) => submit(values, true))}
          testID="goal-add-first-habit"
          style={({ pressed }) => [
            styles.firstHabitRow,
            {
              borderColor: theme.colors.accentBorder,
              borderRadius: theme.radius.lg,
              opacity: pressed ? 0.78 : 1,
            },
          ]}>
          <View
            style={[
              styles.firstHabitIcon,
              {
                backgroundColor: theme.colors.backgroundSecondary,
                borderRadius: theme.radius.sm,
              },
            ]}>
            <Ionicons name="checkmark-circle-outline" size={18} color={theme.colors.accentPrimary} />
          </View>
          <View style={styles.firstHabitCopy}>
            <ThemedText variant="body">{t("Add first habit")}</ThemedText>
            <ThemedText variant="caption" color="textSecondary">
              {t("Optional, can do later")}
            </ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
        </Pressable>

        {serverError ? (
          <ThemedText variant="small" color="statusError" accessibilityRole="alert">
            {serverError}
          </ThemedText>
        ) : null}

        <View style={styles.footer}>
          <Button
            title={t("Create track")}
            onPress={handleSubmit((values) => submit(values, false))}
            loading={createGoal.isPending}
            fullWidth
            testID="goal-submit"
          />
        </View>
      </FormScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: { flexGrow: 1, paddingBottom: 24 },
  form: { flexGrow: 1, gap: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44 },
  cancelBtn: { minHeight: 32, minWidth: 56, justifyContent: 'center' },
  topBarSpacer: { width: 56 },
  card: { borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, paddingHorizontal: 16 },
  firstHabitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  firstHabitIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  firstHabitCopy: { flex: 1, gap: 1 },
  footer: { marginTop: 'auto', paddingTop: 12 },
});
