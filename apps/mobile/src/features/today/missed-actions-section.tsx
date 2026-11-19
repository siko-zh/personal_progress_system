import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useScheduleAction } from '@/features/planning/use-planning';
import { formatLocalDate } from '@/lib/date';
import { hapticCommit, hapticSuccess } from '@/lib/haptics';
import { errorMessage, t, useTranslation } from '@/lib/i18n';
import type { SlotOption } from '@/local-data/missed-actions';
import { addDays } from '@/local-data/time';
import type { MissedTaskDto } from './types';
import type { StartSessionTarget } from './use-today';

/** More than this many missed actions fold behind "Show all". */
const FOLDED_COUNT = 3;

function plannedLabel(item: MissedTaskDto, today: string): string {
  const time = `${item.planned.startTime}–${item.planned.endTime}`;
  if (item.planned.date === today) return t('Planned for {{0}}', time);
  if (item.planned.date === addDays(today, -1)) return t('Yesterday · {{0}}', time);
  return `${formatLocalDate(item.planned.date, { weekday: 'short', month: 'short' })} · ${time}`;
}

/**
 * Planned actions whose time passed with no work recorded (CAL004). Each one
 * says where it would move; nothing moves until the user picks a shortcut.
 */
export function MissedActionsSection({
  items,
  today,
  onStart,
  starting,
}: {
  items: readonly MissedTaskDto[];
  today: string;
  onStart: (target: StartSessionTarget) => void;
  starting: boolean;
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const schedule = useScheduleAction();
  const [expanded, setExpanded] = useState(false);
  const [failure, setFailure] = useState<{ taskId: string; message: string } | null>(null);

  if (items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, FOLDED_COUNT);

  const move = (taskId: string, slot: SlotOption) => {
    void hapticCommit();
    setFailure(null);
    schedule.mutate(
      { taskId, date: slot.date, startTime: slot.startTime, endTime: slot.endTime, targetVersion: 'NORMAL' },
      {
        onSuccess: () => void hapticSuccess(),
        onError: (error) =>
          setFailure({ taskId, message: error instanceof Error ? errorMessage(error) : t('Request failed') }),
      },
    );
  };

  return (
    <View style={styles.group} testID="today-missed">
      <SectionHeader title={t('Missed')} />
      {shown.map((item) => {
        const { task } = item;
        return (
          <View key={task.id} style={styles.row} testID={`missed-${task.id}`}>
            <ThemedText variant="body" numberOfLines={2}>{task.title}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">{plannedLabel(item, today)}</ThemedText>
            <View style={styles.actions}>
              {item.laterToday ? (
                <Button
                  title={t('Later today · {{0}}', item.laterToday.startTime)}
                  variant="secondary"
                  size="sm"
                  disabled={schedule.isPending}
                  onPress={() => move(task.id, item.laterToday!)}
                  testID={`missed-later-${task.id}`}
                />
              ) : null}
              {item.tomorrow ? (
                <Button
                  title={t('Tomorrow · {{0}}', item.tomorrow.startTime)}
                  variant={item.laterToday ? 'quiet' : 'secondary'}
                  size="sm"
                  disabled={schedule.isPending}
                  onPress={() => move(task.id, item.tomorrow!)}
                  testID={`missed-tomorrow-${task.id}`}
                />
              ) : null}
              <Button
                title={
                  item.minimumMinutes !== null
                    ? t('Do the minimum · {{0}} min', item.minimumMinutes)
                    : t('Start focus')
                }
                variant="quiet"
                size="sm"
                loading={starting}
                onPress={() =>
                  onStart(
                    item.minimumMinutes !== null
                      ? { taskId: task.id, plannedMinutes: item.minimumMinutes }
                      : { taskId: task.id },
                  )
                }
                testID={`missed-minimum-${task.id}`}
              />
              <Button
                title={t('Skip')}
                variant="ghost"
                size="sm"
                onPress={() => router.push(`/tasks/${task.id}/skip` as Href)}
                testID={`missed-skip-${task.id}`}
              />
            </View>
            {failure?.taskId === task.id ? (
              <ThemedText variant="small" color="statusError" accessibilityLiveRegion="polite">
                {failure.message}
              </ThemedText>
            ) : null}
          </View>
        );
      })}
      {items.length > FOLDED_COUNT ? (
        <Button
          title={expanded ? t('Show fewer') : t('Show all ({{0}})', items.length)}
          variant="quiet"
          size="sm"
          onPress={() => setExpanded((value) => !value)}
          testID="missed-toggle"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 14 },
  row: { gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
});
