import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetScreen } from '@/components/ui/sheet';
import { LoadingView } from '@/components/ui/states';
import { TimeField, TimeRangePresets } from '@/components/ui/time-field';
import { errorMessage } from '@/lib/i18n';
import type { LocalAvailabilityKind, LocalAvailabilityRule } from '@/local-data/planning';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { DayChips } from './day-chips';
import { useRemoveFreeTime, useSaveFreeTime, useWeekSchedule } from './use-planning';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const createSchema = (copy: ReturnType<typeof getPlanningCopy>) => z.object({
  startTime: z.string().regex(TIME, copy.timeFormat),
  endTime: z.string().regex(TIME, copy.timeFormat),
}).refine((value) => value.endTime > value.startTime, { path: ['endTime'], message: copy.endAfterStart });
type FormValues = z.infer<ReturnType<typeof createSchema>>;

/** Adds free time for several days at once, or changes / removes one window (`id`). */
export function FreeTimeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const schedule = useWeekSchedule();
  const found = id ? schedule.data?.rules.find((item) => item.id === id) : undefined;
  // A removed window stays on screen until the screen closes.
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const rule = found ?? last;
  if (id && !rule) {
    // Cached data can miss a just-added window until the refetch lands.
    return (
      <SheetScreen eyebrow={copy.freeTime} title={copy.freeTimeTitle}>
        {schedule.isFetching ? <LoadingView /> : <ThemedText color="textSecondary">{copy.notInSchedule}</ThemedText>}
      </SheetScreen>
    );
  }
  return <FreeTimeForm key={rule?.id ?? 'new'} rule={rule} />;
}

function FreeTimeForm({ rule }: { rule?: LocalAvailabilityRule }) {
  const router = useRouter();
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const save = useSaveFreeTime(rule?.id);
  const remove = useRemoveFreeTime();
  const [days, setDays] = useState<number[]>(rule ? [rule.dayOfWeek] : [1, 2, 3, 4, 5]);
  const [kind, setKind] = useState<LocalAvailabilityKind>(rule?.kind ?? 'AVAILABLE');
  const [dayError, setDayError] = useState(false);
  const { control, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(createSchema(copy)),
    defaultValues: { startTime: rule?.startTime ?? '18:00', endTime: rule?.endTime ?? '22:00' },
  });
  const watchedStart = useWatch({ control, name: 'startTime' });
  const watchedEnd = useWatch({ control, name: 'endTime' });
  const submit = handleSubmit((values) => {
    if (days.length === 0) return setDayError(true);
    save.mutate({ ...values, days, kind }, { onSuccess: () => router.back() });
  });
  const failure = save.error ?? remove.error;

  return (
    <SheetScreen
      eyebrow={copy.freeTime}
      title={copy.freeTimeTitle}
      keyboardShouldPersistTaps="handled"
      footer={
        <>
          <Button title={copy.save} onPress={submit} loading={save.isPending} fullWidth testID="free-time-save" />
          {rule ? (
            <Button
              title={copy.remove}
              variant="dangerGhost"
              loading={remove.isPending}
              onPress={() => remove.mutate(rule.id, { onSuccess: () => router.back() })}
              fullWidth
              testID="free-time-remove"
            />
          ) : null}
          <Button title={copy.cancel} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      }>
      <DayChips
        days={days}
        onChange={(next) => { setDays(next); setDayError(false); }}
        single={Boolean(rule)}
        error={dayError ? copy.chooseDay : null}
        testID="free-time-day"
      />
      <ThemedText variant="small" color="textSecondary">{copy.windowKind}</ThemedText>
      <SegmentedControl
        value={kind}
        onChange={setKind}
        options={[
          { value: 'AVAILABLE', label: copy.available },
          { value: 'PREFERRED', label: copy.preferredWindows },
          { value: 'AVOID', label: copy.avoidWindows },
        ]}
        testID="free-time-kind"
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Controller control={control} name="startTime" render={({ field }) => (
            <TimeField label={copy.startTime} value={field.value} onChangeText={field.onChange} error={errors.startTime?.message} compact testID="free-time-start" />
          )} />
        </View>
        <View style={styles.flex}>
          <Controller control={control} name="endTime" render={({ field }) => (
            <TimeField label={copy.endTime} value={field.value} onChangeText={field.onChange} error={errors.endTime?.message} compact testID="free-time-end" />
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
        testID="free-time-range"
      />
      {failure ? (
        <ThemedText variant="small" color="statusError">
          {failure instanceof Error ? errorMessage(failure) : copy.saveFailed}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
