import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { hapticSuccess } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useCreateGoal } from './use-goals';
import { goalSchema, type GoalForm } from './validation';

export function GoalCreateScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const createGoal = useCreateGoal();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<GoalForm>({ resolver: zodResolver(goalSchema), defaultValues: { title: '' } });

  const onSubmit = (values: GoalForm) => {
    setServerError(null);
    createGoal.mutate(
      { title: values.title, description: values.description || undefined },
      {
        onSuccess: () => {
          void hapticSuccess();
          router.back();
        },
        onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : t("Create failed")),
      },
    );
  };

  return (
    <Screen>
      <ScrollView
        testID="goal-create-scroll"
        contentContainerStyle={styles.container}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <SectionLabel>{t("New track")}</SectionLabel>
        <ThemedText variant="title">{t("What do you want to build over time?")}</ThemedText>
        <Controller
          control={control}
          name="title"
          render={({ field: { value, onChange } }) => (
            <TextField
              label={t("Title")}
              value={value}
              onChangeText={onChange}
              placeholder={t("For example: Java, Diploma, English")}
              error={errors.title?.message}
              testID="goal-title"
            />
          )}
        />
        <Controller
          control={control}
          name="description"
          render={({ field: { value, onChange } }) => (
            <TextField
              label={t("Description (optional)")}
              value={value ?? ''}
              onChangeText={onChange}
              placeholder={t("Why this matters")}
              error={errors.description?.message}
              testID="goal-description"
            />
          )}
        />
        {serverError ? (
          <ThemedText variant="small" color="statusError">
            {serverError}
          </ThemedText>
        ) : null}
        <Button
          title={t("Create track")}
          onPress={handleSubmit(onSubmit)}
          loading={createGoal.isPending}
          testID="goal-submit"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    gap: spacing.sm2,
  },
});
