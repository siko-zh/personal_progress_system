import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { SheetScreen } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { TrackChips, useTrackChoice } from '@/features/goals/track-chips';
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
  const [goalId, setGoalId] = useTrackChoice(params.goalId);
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
          <DurationPicker
            label={t('Estimated minutes (optional)')}
            placeholder={t('e.g. 45')}
            value={field.value}
            onChangeText={field.onChange}
            min={5}
            max={1440}
            step={5}
            showRuler={false}
            optional
            presets={[15, 30, 45, 60, 90]}
            error={errors.estimatedMinutes?.message}
            testID="task-estimate"
          />
        )}
      />
      <TrackChips value={goalId} onChange={setGoalId} testID="task-track" />

      {createTask.isError ? (
        <ThemedText variant="small" color="statusError">
          {errorMessage(createTask.error)}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}
