import { errorMessage } from '@/lib/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, localRepositories } from '@/local-data/access';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { localDateToday } from '@/lib/date';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';

const createSchema = (copy: ReturnType<typeof getPlanningCopy>) => z.object({
  title: z.string().trim().min(1, copy.titleRequired).max(255),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, copy.dateFormat),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
}).refine((value) => value.endTime > value.startTime, { path: ['endTime'], message: copy.endAfterStart });
type FormValues = z.infer<ReturnType<typeof createSchema>>;

export function CommitmentScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const schema = createSchema(copy);
  const save = useMutation({
    mutationFn: async (values: FormValues) => {
      const { planning } = await localRepositories();
      return planning.createFixedCommitment({ ...values, source: 'MANUAL' });
    },
    onSuccess: () => { void invalidateLocalQueries(queryClient); router.back(); },
  });
  const { control, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { title: '', date: params.date ?? localDateToday(), startTime: '09:00', endTime: '10:00' } });
  return <Screen><ScrollView
    contentContainerStyle={styles.list}
    keyboardDismissMode="on-drag"
    keyboardShouldPersistTaps="handled">
    <View style={styles.header}><ThemedText variant="section" color="accentPrimary">{copy.fixedCommitment}</ThemedText><ThemedText variant="feature">{copy.occupiedTime}</ThemedText></View>
    <Controller control={control} name="title" render={({ field }) => <TextField label={copy.title} value={field.value} onChangeText={field.onChange} error={errors.title?.message} placeholder={copy.commitmentPlaceholder} testID="commitment-title" />} />
    <Controller control={control} name="date" render={({ field }) => <TextField label={copy.date} value={field.value} onChangeText={field.onChange} error={errors.date?.message} testID="commitment-date" />} />
    <View style={styles.row}><View style={styles.flex}><Controller control={control} name="startTime" render={({ field }) => <TextField label={copy.startTime} value={field.value} onChangeText={field.onChange} error={errors.startTime?.message} />} /></View><View style={styles.flex}><Controller control={control} name="endTime" render={({ field }) => <TextField label={copy.endTime} value={field.value} onChangeText={field.onChange} error={errors.endTime?.message} />} /></View></View>
    {save.isError ? <ThemedText variant="small" color="statusError">{save.error instanceof Error ? errorMessage(save.error) : copy.couldNotSave}</ThemedText> : null}
    <Button title={copy.saveCommitment} onPress={handleSubmit((values) => save.mutate(values))} loading={save.isPending} fullWidth testID="commitment-save" />
    <Button title={copy.cancel} variant="ghost" onPress={() => router.back()} fullWidth />
  </ScrollView></Screen>;
}
const styles = StyleSheet.create({ list: { gap: 18, paddingBottom: 40 }, header: { gap: 4 }, row: { flexDirection: 'row', gap: 10 }, flex: { flex: 1 } });
