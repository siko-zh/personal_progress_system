import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { TrackColorPicker } from '@/components/design/track-color-picker';
import { WeeklyNormPicker } from '@/components/design/weekly-norm-picker';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { t, errorMessage, useTranslation } from '@/lib/i18n';
import { spacing } from '@/theme/spacing';
import type { GoalDto } from './types';
import { useUpdateGoal } from './use-goals';
import { goalSchema, type GoalForm } from './validation';

export function GoalEditFields({
  goal,
  initialWeeklyNorm = null,
  onClose,
}: {
  goal: GoalDto;
  initialWeeklyNorm?: number | null;
  onClose: () => void;
}) {
  'use no memo';
  useTranslation();
  const update = useUpdateGoal();
  const [color, setColor] = useState(goal.color);
  const [weeklyNorm, setWeeklyNorm] = useState<number | null>(initialWeeklyNorm);
  const { control, handleSubmit, formState: { errors } } = useForm<GoalForm>({
    resolver: zodResolver(goalSchema), defaultValues: { title: goal.title, description: goal.description ?? '' },
  });
  const title = useWatch({ control, name: 'title' });
  return <View style={{ gap: spacing.sm2 }}>
    {(['title', 'description'] as const).map((name) => <Controller key={name} control={control} name={name} render={({ field }) =>
      <TextField value={field.value ?? ''} onChangeText={field.onChange} label={t(name === 'title' ? 'Title' : 'Description (optional)')} error={errors[name]?.message} editable={!update.isPending} testID={`edit-goal-${name}-${goal.id}`} />
    } />)}
    <TrackColorPicker value={color} onChange={setColor} trackName={title} testID={`edit-goal-color-${goal.id}`} />
    <WeeklyNormPicker value={weeklyNorm} onChange={setWeeklyNorm} disabled={update.isPending} testID={`edit-goal-norm-${goal.id}`} />
    {update.error ? <ThemedText color="statusError" accessibilityRole="alert">{errorMessage(update.error)}</ThemedText> : null}
    <Button
      title={t('Save')}
      loading={update.isPending}
      testID={`save-goal-${goal.id}`}
      onPress={handleSubmit((values) =>
        update.mutate(
          {
            id: goal.id,
            values,
            color,
            weeklyNorm: weeklyNorm !== initialWeeklyNorm ? weeklyNorm : undefined,
          },
          { onSuccess: onClose },
        ),
      )}
    />
    <Button title={t('Cancel')} variant="ghost" disabled={update.isPending} onPress={onClose} />
  </View>;
}
