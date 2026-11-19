import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { TrackColorPicker } from '@/components/design/track-color-picker';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { hapticSuccess } from '@/lib/haptics';
import { pickDefaultTrackColor, type TrackColorKey } from '@/local-data/track-colors';
import { useCreateGoal, useGoals } from './use-goals';
import { goalSchema, type GoalForm } from './validation';

export function GoalCreateScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const createGoal = useCreateGoal();
  const goals = useGoals();
  const [serverError, setServerError] = useState<string | null>(null);
  const [chosenColor, setChosenColor] = useState<TrackColorKey | null>(null);
  // Until the person picks, the colour the repository would give: first one no active track uses.
  const color =
    chosenColor ?? pickDefaultTrackColor((goals.data ?? []).filter((goal) => goal.status === 'ACTIVE').map((goal) => goal.color));
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<GoalForm>({ resolver: zodResolver(goalSchema), defaultValues: { title: '' } });

  const title = useWatch({ control, name: 'title' });

  const onSubmit = (values: GoalForm) => {
    setServerError(null);
    createGoal.mutate(
      { title: values.title, description: values.description || undefined, color: chosenColor ?? undefined },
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
    <SheetScreen
      testID="goal-create-scroll"
      eyebrow={t("New track")}
      title={t("What do you want to build over time?")}
      footer={
        <>
          <Button
            title={t("Create track")}
            onPress={handleSubmit(onSubmit)}
            loading={createGoal.isPending}
            fullWidth
            testID="goal-submit"
          />
          <Button title={t("Cancel")} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      }>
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
            error={errors.title?.message}
            testID="goal-title"
          />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field: { value, onChange, ref } }) => (
          <TextField
            ref={ref}
            label={t("Description (optional)")}
            value={value ?? ''}
            onChangeText={onChange}
            placeholder={t("Why this matters")}
            error={errors.description?.message}
            testID="goal-description"
          />
        )}
      />
      <TrackColorPicker value={color} onChange={setChosenColor} trackName={title} />
      {serverError ? (
        <ThemedText variant="small" color="statusError">
          {serverError}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}
