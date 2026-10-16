import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SheetScreen } from '@/components/ui/sheet';
import { LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { useAiAssistantAvailable } from '@/features/ai/availability';
import { habitMinuteDefaults } from '@/features/profile/session-defaults';
import { useProfile } from '@/features/profile/use-profile';
import { hapticSuccess } from '@/lib/haptics';
import { useCreateHabit } from './use-habits';
import { HabitAdvancedFields, HabitTargetFields } from './habit-settings-fields';
import { habitFieldsFromForm, habitFormDefaults, habitSchema, type HabitForm } from './validation';

export function HabitCreateScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const profile = useProfile();
  // Defaults come from the person's own session lengths, so the form waits for them.
  if (profile.isPending) {
    return (
      <Screen>
        <LoadingView />
      </Screen>
    );
  }
  return <HabitCreateForm defaults={habitMinuteDefaults(profile.data)} />;
}

function HabitCreateForm({ defaults }: { defaults: { normal: number; minimum: number } }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  const aiAvailable = useAiAssistantAvailable();
  useTranslation();
  const router = useRouter();
  const { goalId, areaId, title, normal, minimum } = useLocalSearchParams<{
    goalId?: string;
    areaId?: string;
    title?: string;
    normal?: string;
    minimum?: string;
  }>();
  const createHabit = useCreateHabit();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<HabitForm>({
    resolver: zodResolver(habitSchema),
    defaultValues: habitFormDefaults({
      title,
      normal: normal ?? String(defaults.normal),
      minimum: minimum ?? String(defaults.minimum),
    }),
  });

  const onSubmit = (values: HabitForm) => {
    setServerError(null);
    createHabit.mutate(
      {
        title: values.title,
        goalId: goalId || undefined,
        areaId: areaId || undefined,
        ...habitFieldsFromForm(values),
      },
      {
        onSuccess: () => {
          void hapticSuccess();
          router.back();
        },
        onError: (error) =>
          setServerError(error instanceof Error ? errorMessage(error) : t("Create failed")),
      },
    );
  };

  return (
    <SheetScreen
      eyebrow={t("New habit")}
      title={t("What do you want to work on?")}
      footer={
        <>
          <Button
            title={t("Create habit")}
            onPress={handleSubmit(onSubmit)}
            loading={createHabit.isPending}
            fullWidth
            testID="habit-submit"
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
            placeholder={t("Study Spring Boot")}
            error={errors.title?.message}
            testID="habit-title"
          />
        )}
      />
      <HabitTargetFields
        control={control}
        errors={errors}
        placeholders={{ normal: String(defaults.normal), minimum: String(defaults.minimum) }}
      />
      <HabitAdvancedFields control={control} errors={errors} />
      {serverError ? (
        <ThemedText variant="small" color="statusError">
          {serverError}
        </ThemedText>
      ) : null}
      {aiAvailable ? (
        <Button
          title={t("Describe in words")}
          variant="secondary"
          onPress={() =>
            router.push(
              `/ai-habit?${new URLSearchParams({
                ...(goalId ? { goalId } : {}),
                ...(areaId ? { areaId } : {}),
              }).toString()}`,
            )
          }
          testID="habit-ai"
        />
      ) : null}
    </SheetScreen>
  );
}
