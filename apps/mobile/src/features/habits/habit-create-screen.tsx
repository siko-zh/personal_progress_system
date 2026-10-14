import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { aiAssistantAvailable } from '@/features/ai/availability';
import { habitMinuteDefaults } from '@/features/profile/session-defaults';
import { useProfile } from '@/features/profile/use-profile';
import { hapticSuccess } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useCreateHabit } from './use-habits';
import { habitSchema, type HabitForm } from './validation';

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
    defaultValues: {
      title: title ?? '',
      normalMinutes: normal ?? String(defaults.normal),
      minimumMinutes: minimum ?? String(defaults.minimum),
    },
  });

  const onSubmit = (values: HabitForm) => {
    setServerError(null);
    createHabit.mutate(
      {
        title: values.title,
        goalId: goalId || undefined,
        areaId: areaId || undefined,
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: Number(values.normalMinutes),
        minimumTarget: Number(values.minimumMinutes),
        targetUnit: 'MINUTES',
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
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <SectionLabel>{t("New habit")}</SectionLabel>
        <ThemedText variant="title">{t("What do you want to work on?")}</ThemedText>
        <Controller
          control={control}
          name="title"
          render={({ field: { value, onChange } }) => (
            <TextField
              label={t("Title")}
              value={value}
              onChangeText={onChange}
              placeholder={t("Study Spring Boot")}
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
              placeholder={String(defaults.normal)}
              keyboardType="numeric"
              selectTextOnFocus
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
              placeholder={String(defaults.minimum)}
              keyboardType="numeric"
              selectTextOnFocus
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
          title={t("Create habit")}
          onPress={handleSubmit(onSubmit)}
          loading={createHabit.isPending}
          testID="habit-submit"
        />
        {aiAssistantAvailable() ? (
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
