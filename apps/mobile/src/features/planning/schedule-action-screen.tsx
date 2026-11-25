import { errorMessage } from '@/lib/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design/chip';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { TIME_PATTERN, TimeField } from '@/components/ui/time-field';
import { formatLocalDate } from '@/lib/date';
import { minutesOfDay, timeOfDay } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { DateChips } from './date-chips';
import { fittingStarts } from './time';
import type { ScheduleDraftDto } from './types';
import { useScheduleAction, useScheduleDraft, useUnscheduleAction } from './use-planning';

type Version = ScheduleDraftDto['version'];

/** Puts a habit or task on a day and start; the length follows its plan. */
export function ScheduleActionScreen() {
  "use no memo"; // Dates and labels follow the current language.
  const params = useLocalSearchParams<{ taskId?: string; habitId?: string; date?: string }>();
  const router = useRouter();
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const [date, setDate] = useState<string | null>(params.date ?? null);
  const [shorter, setShorter] = useState(false);
  // A start the person typed or tapped; until then the first free start is used.
  const [picked, setPicked] = useState<string | null>(null);
  const draft = useScheduleDraft({ taskId: params.taskId, habitId: params.habitId, date });
  const schedule = useScheduleAction();
  const unschedule = useUnscheduleAction();

  if (draft.isPending) {
    return <SheetScreen eyebrow={copy.plan} title={copy.schedule}><LoadingView /></SheetScreen>;
  }
  if (draft.error) {
    return (
      <SheetScreen eyebrow={copy.plan} title={copy.schedule}>
        <ErrorView message={errorMessage(draft.error)} onRetry={() => void draft.refetch()} />
      </SheetScreen>
    );
  }

  const data = draft.data;
  const minutes = shorter && data.minimumMinutes !== null ? data.minimumMinutes : data.minutes;
  const version: Version = shorter && data.minimumMinutes !== null ? 'MINIMUM' : data.version;
  const starts = fittingStarts(data.windows, minutes, data.notBefore);
  const start = picked ?? starts[0] ?? (data.current?.date === data.date ? data.current.startTime : '');
  const endMinute = TIME_PATTERN.test(start) ? minutesOfDay(start) + minutes : null;
  const problem = !TIME_PATTERN.test(start) ? copy.timeFormat : endMinute! > 24 * 60 ? copy.endsAfterMidnight : null;
  const choose = (next: { date?: string; shorter?: boolean }) => {
    if (next.date !== undefined) setDate(next.date);
    if (next.shorter !== undefined) setShorter(next.shorter);
    setPicked(null);
  };
  const submit = () => {
    if (problem) return;
    schedule.mutate(
      {
        ...(params.taskId ? { taskId: params.taskId } : { habitId: params.habitId }),
        date: data.date,
        startTime: start,
        endTime: timeOfDay(endMinute!),
        targetVersion: version,
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <SheetScreen
      eyebrow={copy.plan}
      title={data.title}
      description={data.current
        ? copy.plannedAt(`${formatLocalDate(data.current.date, { weekday: 'short', month: 'short' })}, ${data.current.startTime}`)
        : copy.scheduleHint}
      keyboardShouldPersistTaps="handled"
      footer={
        <>
          <Button title={copy.confirmTime} onPress={submit} loading={schedule.isPending} disabled={Boolean(problem)} fullWidth testID="schedule-confirm" />
          {params.taskId && data.current ? (
            <Button
              title={copy.unscheduleAction}
              variant="dangerGhost"
              loading={unschedule.isPending}
              onPress={() => unschedule.mutate(params.taskId!, { onSuccess: () => router.back() })}
              fullWidth
              testID="schedule-unschedule"
            />
          ) : null}
          <Button title={copy.cancel} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      }>
      <DateChips from={data.today} value={data.date} onChange={(next) => choose({ date: next })} testID="schedule-date" />
      {data.minimumMinutes !== null ? (
        <View style={styles.chips}>
          <Chip label={copy.normalLength(data.minutes)} tone={shorter ? 'neutral' : 'accent'} selected={!shorter} onPress={() => choose({ shorter: false })} testID="schedule-normal" />
          <Chip label={copy.minimumLength(data.minimumMinutes)} tone={shorter ? 'accent' : 'neutral'} selected={shorter} onPress={() => choose({ shorter: true })} testID="schedule-minimum" />
        </View>
      ) : null}
      {starts.length > 0 ? (
        <View style={styles.group}>
          <ThemedText variant="small" color="textSecondary">{copy.freeStarts}</ThemedText>
          <View style={styles.chips}>
            {starts.map((time) => (
              <Chip key={time} label={time} tone={start === time ? 'accent' : 'neutral'} selected={start === time} onPress={() => setPicked(time)} testID={`schedule-start-${time}`} />
            ))}
          </View>
        </View>
      ) : (
        <ThemedText variant="small" color="textSecondary" testID="schedule-no-window">{copy.noFreeWindow(minutes)}</ThemedText>
      )}
      <TimeField
        label={copy.startTime}
        value={start}
        onChangeText={setPicked}
        hint={problem ? undefined : copy.lengthUntil(minutes, timeOfDay(endMinute!))}
        error={start && problem ? problem : undefined}
        testID="schedule-start"
      />
      {schedule.isError || unschedule.isError ? (
        <ThemedText variant="small" color="statusError">
          {(schedule.error ?? unschedule.error) instanceof Error
            ? errorMessage(schedule.error ?? unschedule.error)
            : copy.couldNotSchedule}
        </ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
