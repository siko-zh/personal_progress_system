import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { SheetScreen } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { DateChips } from '@/features/planning/date-chips';
import { errorMessage, t, useTranslation } from '@/lib/i18n';
import { addDays } from '@/local-data/time';
import { formatDuration } from './history-screen';
import type { WorkSessionListItemDto } from './types';
import { useDeleteSession, useEditSession, useSessionEdit } from './use-history';

/** Corrects or deletes one finished session; Momentum and statistics follow. */
export function SessionEditScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const edit = useSessionEdit(id ?? '');
  // A deleted record stays on screen until the screen closes.
  const [last, setLast] = useState<{ session: WorkSessionListItemDto; localDate: string } | null>(null);
  const found = edit.data?.session && edit.data.localDate ? { session: edit.data.session, localDate: edit.data.localDate } : null;
  if (found && found.session !== last?.session) setLast(found);
  const shown = found ?? last;

  if (edit.isPending) return <SheetScreen title={t('Correct the record')}><LoadingView /></SheetScreen>;
  if (edit.error) {
    return (
      <SheetScreen title={t('Correct the record')}>
        <ErrorView message={errorMessage(edit.error)} onRetry={() => void edit.refetch()} />
      </SheetScreen>
    );
  }
  if (!shown) {
    return (
      <SheetScreen title={t('Correct the record')}>
        <ThemedText color="textSecondary">{t('This record no longer exists.')}</ThemedText>
      </SheetScreen>
    );
  }
  return <SessionEditForm key={shown.session.id} session={shown.session} localDate={shown.localDate} today={edit.data.today} />;
}

function SessionEditForm({ session, localDate, today }: { session: WorkSessionListItemDto; localDate: string; today: string }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const save = useEditSession();
  const remove = useDeleteSession();
  const [date, setDate] = useState(localDate);
  const [minutes, setMinutes] = useState(String(session.durationMinutes ?? ''));
  const [result, setResult] = useState(session.resultNote ?? '');
  const [confirming, setConfirming] = useState(false);
  const minutesValue = /^\d+$/.test(minutes) ? Number(minutes) : null;
  const minutesError = minutesValue === null ? t('Enter a whole number') : minutesValue < 1 || minutesValue > 1440 ? t('Between 1 and 1440') : null;
  const failure = save.error ?? remove.error;
  const title = session.title ?? session.habitTitle ?? session.taskTitle ?? t('No target');

  return (
    <SheetScreen
      eyebrow={t('Correct the record')}
      title={title}
      keyboardShouldPersistTaps="handled"
      footer={confirming ? (
        <View style={styles.confirm} testID="session-delete-confirmation">
          <ThemedText variant="body">
            {t('Delete {{0}} of work? Momentum and statistics will be recalculated.', formatDuration(session.durationMinutes))}
          </ThemedText>
          <Button
            title={t('Delete')}
            variant="danger"
            loading={remove.isPending}
            onPress={() => remove.mutate(session.id, { onSuccess: () => router.back() })}
            fullWidth
            testID="session-delete-confirm"
          />
          <Button title={t('Keep')} variant="ghost" onPress={() => setConfirming(false)} fullWidth />
        </View>
      ) : (
        <>
          <Button
            title={t('Save')}
            disabled={minutesError !== null}
            loading={save.isPending}
            onPress={() => save.mutate(
              {
                id: session.id,
                input: {
                  durationMinutes: minutesValue!,
                  ...(date !== localDate ? { localDate: date } : {}),
                  resultNote: result,
                },
              },
              { onSuccess: () => router.back() },
            )}
            fullWidth
            testID="session-edit-save"
          />
          <Button title={t('Delete the record')} variant="dangerGhost" onPress={() => setConfirming(true)} fullWidth testID="session-delete" />
          <Button title={t('Cancel')} variant="ghost" onPress={() => router.back()} fullWidth />
        </>
      )}>
      <DateChips from={addDays(today, -6)} today={today} value={date} onChange={setDate} testID="session-edit-day" />
      <DurationPicker
        label={t('Duration (minutes)')}
        value={minutes}
        onChangeText={setMinutes}
        min={1}
        max={1440}
        step={5}
        rulerMax={120}
        presets={[15, 25, 30, 45, 60, 90]}
        error={minutesError ?? undefined}
        testID="session-edit-minutes"
      />
      <TextField label={t('Result (optional)')} value={result} onChangeText={setResult} testID="session-edit-result" />
      {failure ? (
        <ThemedText variant="small" color="statusError">{errorMessage(failure)}</ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  confirm: { gap: 10 },
});
