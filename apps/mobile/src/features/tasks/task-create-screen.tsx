import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Chip } from '@/components/design/chip';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { useGoals } from '@/features/goals/use-goals';
import { hapticSuccess } from '@/lib/haptics';
import { errorMessage, t, useTranslation } from '@/lib/i18n';
import { invalidateLocalQueries, localRepositories } from '@/local-data/access';

const taskSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(255),
  estimatedMinutes: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (/^\d+$/.test(value) && Number(value) > 0),
      'Enter a positive whole number',
    ),
});

type TaskForm = z.infer<typeof taskSchema>;

export function TaskCreateScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ goalId?: string }>();
  const fromTrack = typeof params.goalId === 'string' && params.goalId !== '';
  const [goalId, setGoalId] = useState<string | null>(fromTrack ? params.goalId! : null);
  const tracks = (useGoals().data ?? []).filter((goal) => goal.status === 'ACTIVE');
  const queryClient = useQueryClient();
  const createTask = useMutation({
    mutationFn: async (values: TaskForm) => {
      const { planning } = await localRepositories();
      return planning.createTask({
        title: values.title.trim(),
        goalId,
        estimatedMinutes: values.estimatedMinutes ? Number(values.estimatedMinutes) : null,
      });
    },
    onSuccess: () => {
      void hapticSuccess();
      void invalidateLocalQueries(queryClient);
      // From a track the task belongs back there; quick add hands it to Calendar to schedule.
      if (fromTrack) router.back();
      else router.dismissTo('/calendar' as Href);
    },
  });
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: '', estimatedMinutes: '' },
  });

  return (
    <SheetScreen
      eyebrow={t('Add Task')}
      title={t('Capture the next action')}
      description={t('It will appear in Calendar, ready to schedule.')}
      keyboardShouldPersistTaps="handled"
      footer={
        <>
          <Button
            title={t('Save task')}
            onPress={handleSubmit((values) => createTask.mutate(values))}
            loading={createTask.isPending}
            fullWidth
            testID="task-save"
          />
          <Button
            title={t('Cancel')}
            variant="ghost"
            onPress={() => router.back()}
            fullWidth
          />
        </>
      }>
      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <TextField
            label={t('Title')}
            placeholder={t('What needs to be done?')}
            value={field.value}
            onChangeText={field.onChange}
            error={errors.title?.message}
            testID="task-title"
          />
        )}
      />
      <Controller
        control={control}
        name="estimatedMinutes"
        render={({ field }) => (
          <TextField
            label={t('Estimated minutes (optional)')}
            placeholder={t('e.g. 45')}
            keyboardType="number-pad"
            value={field.value}
            onChangeText={field.onChange}
            error={errors.estimatedMinutes?.message}
            testID="task-estimate"
          />
        )}
      />
      {tracks.length > 0 ? (
        <View style={styles.tracks} accessibilityRole="radiogroup" accessibilityLabel={t('Track')}>
          <ThemedText variant="small" color="textSecondary">{t('Track')}</ThemedText>
          <View style={styles.trackChips}>
            {tracks.map((track) => (
              <Chip
                key={track.id}
                label={track.title}
                selected={goalId === track.id}
                onPress={() => setGoalId(goalId === track.id ? null : track.id)}
                testID={`task-track-${track.id}`}
              />
            ))}
            <Chip
              label={t('No track')}
              selected={goalId === null}
              onPress={() => setGoalId(null)}
              testID="task-track-none"
            />
          </View>
        </View>
      ) : null}

      {createTask.isError ? (
        <ThemedText variant="small" color="statusError">
          {errorMessage(createTask.error)}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  tracks: { gap: 6 },
  trackChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
