import { errorMessage } from '@/lib/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { localDateToday } from '@/lib/date';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { useScheduleAction } from './use-planning';

const createSchema = (copy: ReturnType<typeof getPlanningCopy>) => z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, copy.dateFormat),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
  targetVersion: z.enum(['NORMAL', 'MINIMUM']),
}).refine((value) => value.endTime > value.startTime, { path: ['endTime'], message: copy.endAfterStart });

type FormValues = z.infer<ReturnType<typeof createSchema>>;

export function ScheduleActionScreen() {
  const params = useLocalSearchParams<{ taskId?: string; habitId?: string; date?: string }>();
  const router = useRouter();
  const schedule = useScheduleAction();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const schema = createSchema(copy);
  const { control, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: params.date ?? localDateToday(), startTime: '18:00', endTime: '19:00', targetVersion: 'NORMAL' },
  });
  const targetVersion = useWatch({ control, name: 'targetVersion' });

  const submit = (values: FormValues) => {
    schedule.mutate({
      ...(params.taskId ? { taskId: params.taskId } : { habitId: params.habitId }),
      ...values,
    }, { onSuccess: () => router.back() });
  };

  return <Screen>
    <ScrollView
      contentContainerStyle={styles.list}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <ThemedText variant="section" color="accentPrimary">{copy.plan}</ThemedText>
        <ThemedText variant="feature">{copy.realisticTime}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{copy.validationNotice}</ThemedText>
      </View>
      <Controller control={control} name="date" render={({ field }) => <TextField label={copy.date} value={field.value} onChangeText={field.onChange} error={errors.date?.message} testID="schedule-date" />} />
      <View style={styles.row}>
        <View style={styles.flex}><Controller control={control} name="startTime" render={({ field }) => <TextField label={copy.startTime} value={field.value} onChangeText={field.onChange} error={errors.startTime?.message} testID="schedule-start" />} /></View>
        <View style={styles.flex}><Controller control={control} name="endTime" render={({ field }) => <TextField label={copy.endTime} value={field.value} onChangeText={field.onChange} error={errors.endTime?.message} testID="schedule-end" />} /></View>
      </View>
      {params.habitId ? <View style={styles.group}>
        <ThemedText variant="small" color="textSecondary">{copy.targetVersion}</ThemedText>
        <View style={styles.row}>
          <Button title={copy.normal} variant={targetVersion === 'NORMAL' ? 'primary' : 'secondary'} size="sm" onPress={() => setValue('targetVersion', 'NORMAL')} />
          <Button title={copy.minimum} variant={targetVersion === 'MINIMUM' ? 'primary' : 'secondary'} size="sm" onPress={() => setValue('targetVersion', 'MINIMUM')} />
        </View>
      </View> : null}
      {schedule.isError ? <ThemedText variant="small" color="statusError">{schedule.error instanceof Error ? errorMessage(schedule.error) : copy.couldNotSchedule}</ThemedText> : null}
      <Button title={copy.confirmTime} onPress={handleSubmit(submit)} loading={schedule.isPending} fullWidth testID="schedule-confirm" />
      <Button title={copy.cancel} variant="ghost" onPress={() => router.back()} fullWidth />
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({ list: { gap: 18, paddingBottom: 40 }, header: { gap: 4 }, row: { flexDirection: 'row', gap: 10 }, flex: { flex: 1 }, group: { gap: 8 } });
