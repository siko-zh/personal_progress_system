import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { apiPost } from '@/api/client';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { hapticSuccess } from '@/lib/haptics';
import { errorMessage, t, useTranslation } from '@/lib/i18n';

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
  const queryClient = useQueryClient();
  const createTask = useMutation({
    mutationFn: (values: TaskForm) =>
      apiPost('/tasks', {
        title: values.title.trim(),
        estimatedMinutes: values.estimatedMinutes
          ? Number(values.estimatedMinutes)
          : null,
      }),
    onSuccess: () => {
      void hapticSuccess();
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['planning'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      router.dismissTo('/calendar' as Href);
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

      {createTask.isError ? (
        <ThemedText variant="small" color="statusError">
          {errorMessage(createTask.error)}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}
