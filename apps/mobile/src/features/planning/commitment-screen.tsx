import { errorMessage } from '@/lib/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetScreen } from '@/components/ui/sheet';
import { LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { TimeField, TimeRangePresets } from '@/components/ui/time-field';
import { ThemedText } from '@/components/themed-text';
import type { LocalFixedCommitment } from '@/local-data/planning';
import { isoDayOfWeek } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { DateChips } from './date-chips';
import { DayChips } from './day-chips';
import { useDeleteBusyTime, usePlanningToday, useSaveBusyTime, useWeekSchedule } from './use-planning';

const createSchema = (copy: ReturnType<typeof getPlanningCopy>) => z.object({
  title: z.string().trim().min(1, copy.titleRequired).max(255),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, copy.dateFormat),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
}).refine((value) => value.endTime > value.startTime, { path: ['endTime'], message: copy.endAfterStart });
type FormValues = z.infer<ReturnType<typeof createSchema>>;
type Repeat = 'ONCE' | 'WEEKLY';

/** Busy time: once on a date or every week on chosen days; `id` changes or deletes one block. */
export function CommitmentScreen() {
  const params = useLocalSearchParams<{ date?: string; id?: string }>();
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const schedule = useWeekSchedule();
  const today = usePlanningToday();
  const found = params.id ? schedule.data?.commitments.find((item) => item.id === params.id) : undefined;
  // A deleted block stays on screen until the screen closes.
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const commitment = found ?? last;
  if (!today.data || (params.id && !commitment)) {
    // Cached data can miss a just-added block until the refetch lands.
    return (
      <SheetScreen eyebrow={copy.busyTime} title={copy.busyTimeTitle}>
        {!today.data || schedule.isFetching ? <LoadingView /> : <ThemedText color="textSecondary">{copy.notInSchedule}</ThemedText>}
      </SheetScreen>
    );
  }
  return <CommitmentForm key={commitment?.id ?? 'new'} commitment={commitment} today={today.data} date={params.date ?? today.data} />;
}

function CommitmentForm({ commitment, today, date }: { commitment?: LocalFixedCommitment; today: string; date: string }) {
  const router = useRouter();
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const save = useSaveBusyTime(commitment?.id);
  const remove = useDeleteBusyTime();
  const [repeat, setRepeat] = useState<Repeat>(commitment?.dayOfWeek ? 'WEEKLY' : 'ONCE');
  const [days, setDays] = useState<number[]>([commitment?.dayOfWeek ?? isoDayOfWeek(commitment?.date ?? date)]);
  const [dayError, setDayError] = useState(false);
  const { control, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(createSchema(copy)),
    defaultValues: {
      title: commitment?.title ?? '',
      date: commitment?.date ?? date,
      startTime: commitment?.startTime ?? '09:00',
      endTime: commitment?.endTime ?? '10:00',
    },
  });
  const weekly = repeat === 'WEEKLY';
  const submit = handleSubmit((values) => {
    if (weekly && days.length === 0) return setDayError(true);
    save.mutate(
      { title: values.title.trim(), date: weekly ? null : values.date, days, startTime: values.startTime, endTime: values.endTime },
      { onSuccess: () => router.back() },
    );
  });
  const failure = save.error ?? remove.error;

  const watchedStart = useWatch({ control, name: 'startTime' });
  const watchedEnd = useWatch({ control, name: 'endTime' });

  return (
    <SheetScreen
      eyebrow={copy.busyTime}
      title={copy.busyTimeTitle}
      keyboardShouldPersistTaps="handled"
      footer={
        <>
          <Button title={copy.save} onPress={submit} loading={save.isPending} fullWidth testID="commitment-save" />
          {commitment ? (
            <Button
              title={copy.remove}
              variant="dangerGhost"
              loading={remove.isPending}
              onPress={() => remove.mutate(commitment.id, { onSuccess: () => router.back() })}
              fullWidth
              testID="commitment-remove"
            />
          ) : null}
          <Button title={copy.cancel} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      }>
      <Controller control={control} name="title" render={({ field }) => (
        <TextField label={copy.title} value={field.value} onChangeText={field.onChange} error={errors.title?.message} placeholder={copy.commitmentPlaceholder} testID="commitment-title" />
      )} />
      <ThemedText variant="small" color="textSecondary">{copy.repeats}</ThemedText>
      <SegmentedControl
        value={repeat}
        onChange={setRepeat}
        options={[{ value: 'ONCE', label: copy.once }, { value: 'WEEKLY', label: copy.everyWeek }]}
        testID="commitment-repeat"
      />
      {weekly ? (
        <DayChips
          days={days}
          onChange={(next) => { setDays(next); setDayError(false); }}
          single={Boolean(commitment)}
          error={dayError ? copy.chooseDay : null}
          testID="commitment-day"
        />
      ) : (
        <Controller control={control} name="date" render={({ field }) => (
          <DateChips from={today} count={14} value={field.value} onChange={field.onChange} testID="commitment-date" />
        )} />
      )}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Controller control={control} name="startTime" render={({ field }) => (
            <TimeField label={copy.startTime} value={field.value} onChangeText={field.onChange} error={errors.startTime?.message} compact testID="commitment-start" />
          )} />
        </View>
        <View style={styles.flex}>
          <Controller control={control} name="endTime" render={({ field }) => (
            <TimeField label={copy.endTime} value={field.value} onChangeText={field.onChange} error={errors.endTime?.message} compact testID="commitment-end" />
          )} />
        </View>
      </View>
      <TimeRangePresets
        startTime={watchedStart}
        endTime={watchedEnd}
        onSelect={(start, end) => {
          setValue('startTime', start, { shouldValidate: true });
          setValue('endTime', end, { shouldValidate: true });
        }}
        testID="commitment-range"
      />
      {failure ? (
        <ThemedText variant="small" color="statusError">
          {failure instanceof Error ? errorMessage(failure) : copy.couldNotSave}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 10 }, flex: { flex: 1 } });
