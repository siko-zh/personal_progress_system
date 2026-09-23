import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { hapticSuccess } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useCreateHabit } from './use-habits';
import { habitSchema, type HabitForm } from './validation';

export function HabitCreateScreen() {
  const router = useRouter();
  const { areaId, title, normal, minimum } = useLocalSearchParams<{
    areaId: string;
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
      normalMinutes: normal ?? '60',
      minimumMinutes: minimum ?? '20',
    },
  });

  const onSubmit = (values: HabitForm) => {
    setServerError(null);
    createHabit.mutate(
      {
        title: values.title,
        areaId,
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
          setServerError(error instanceof Error ? error.message : 'Create failed'),
      },
    );
  };

  return (
    <Screen>
      <View style={styles.container}>
        <SectionLabel>New habit</SectionLabel>
        <ThemedText variant="title">What will you repeat daily?</ThemedText>
        <Controller
          control={control}
          name="title"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Title"
              value={value}
              onChangeText={onChange}
              placeholder="Study Java"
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
              label="Normal day (minutes)"
              value={value}
              onChangeText={onChange}
              placeholder="60"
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
              label="Minimum day (minutes)"
              value={value}
              onChangeText={onChange}
              placeholder="20"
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
          title="Create habit"
          onPress={handleSubmit(onSubmit)}
          loading={createHabit.isPending}
          testID="habit-submit"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.sm2,
  },
});
