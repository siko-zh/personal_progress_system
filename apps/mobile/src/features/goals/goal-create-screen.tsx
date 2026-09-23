import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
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
import { useCreateGoal } from './use-goals';
import { goalSchema, type GoalForm } from './validation';

export function GoalCreateScreen() {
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
        onError: (error) => setServerError(error instanceof Error ? error.message : 'Create failed'),
      },
    );
  };

  return (
    <Screen>
      <View style={styles.container}>
        <SectionLabel>New goal</SectionLabel>
        <ThemedText variant="title">What are you moving toward?</ThemedText>
        <Controller
          control={control}
          name="title"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Title"
              value={value}
              onChangeText={onChange}
              placeholder="Junior Java Backend Developer"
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
              label="Description (optional)"
              value={value ?? ''}
              onChangeText={onChange}
              placeholder="Why this matters"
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
          title="Create goal"
          onPress={handleSubmit(onSubmit)}
          loading={createGoal.isPending}
          testID="goal-submit"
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
