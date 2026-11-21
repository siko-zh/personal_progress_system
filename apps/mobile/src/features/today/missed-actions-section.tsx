import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { useScheduleAction } from '@/features/planning/use-planning';
import { formatLocalDate } from '@/lib/date';
import { hapticCommit, hapticSuccess } from '@/lib/haptics';
import { errorMessage, t, useTranslation } from '@/lib/i18n';
import type { SlotOption } from '@/local-data/missed-actions';
import { addDays } from '@/local-data/time';
import type { MissedTaskDto } from './types';
import type { StartSessionTarget } from './use-today';

function plannedLabel(item: MissedTaskDto, today: string): string {
  const time = `${item.planned.startTime}–${item.planned.endTime}`;
  if (item.planned.date === today) return t('Planned for {{0}}', time);
  if (item.planned.date === addDays(today, -1)) return t('Yesterday · {{0}}', time);
  return `${formatLocalDate(item.planned.date, { weekday: 'short', month: 'short' })} · ${time}`;
}

/** «Пропущено вчера:» for one missed action, by the day it was planned for. */
function bannerPrefix(item: MissedTaskDto, today: string): string {
  if (item.planned.date === today) return t('Missed today:');
  if (item.planned.date === addDays(today, -1)) return t('Missed yesterday:');
  return t('Missed {{0}}:', formatLocalDate(item.planned.date, { month: 'long' }));
}

/**
 * One quiet line for planned actions whose time passed with no work recorded
 * (CAL004). «Перенести» reveals, per action, where it would move; nothing moves
 * until the user picks a shortcut.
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
  const theme = useTheme();
  const schedule = useScheduleAction();
  const [expanded, setExpanded] = useState(false);
  const [failure, setFailure] = useState<{ taskId: string; message: string } | null>(null);

  if (items.length === 0) return null;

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
      <View
        style={[
          styles.banner,
          { backgroundColor: theme.colors.backgroundSecondary, borderRadius: theme.radius.md },
        ]}>
        <ThemedText variant="small" style={styles.bannerText} numberOfLines={2}>
          {items.length === 1 ? (
            <>
              {bannerPrefix(items[0], today)}{' '}
              <ThemedText variant="small" style={styles.name}>{items[0].task.title}</ThemedText>
            </>
          ) : (
            t('Missed this week: {{0}}', items.length)
          )}
        </ThemedText>
        <Button
          title={expanded ? t('Hide options') : t('Reschedule')}
          variant="quiet"
          size="sm"
          expanded={expanded}
          onPress={() => setExpanded((value) => !value)}
          testID="missed-toggle"
        />
      </View>
      {expanded ? items.map((item) => {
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
      }) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingRight: 8, paddingLeft: 12 },
  bannerText: { flex: 1 },
  name: { fontWeight: '600' },
  row: { gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
});
