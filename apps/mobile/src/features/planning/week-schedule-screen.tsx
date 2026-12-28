import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SheetScreen } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { useTheme } from '@/hooks/use-theme';
import { formatLocalDate, isoWeekdayName, localDateToday } from '@/lib/date';
import { errorMessage } from '@/lib/i18n';
import type { LocalAvailabilityKind } from '@/local-data/planning';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import { useWeekSchedule } from './use-planning';

type Row = { key: string; time: string; label: string; busy: boolean; href: Href };

/** The recurring week (free and busy time by weekday) plus upcoming one-off busy time. */
export function WeekScheduleScreen() {
  "use no memo"; // Day names and dates follow the current language.
  const router = useRouter();
  const theme = useTheme();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const schedule = useWeekSchedule();
  const kindLabel: Record<LocalAvailabilityKind, string> = {
    AVAILABLE: copy.available, PREFERRED: copy.preferredWindows, AVOID: copy.avoidWindows,
  };

  const content = () => {
    if (schedule.isPending) return <LoadingView />;
    if (schedule.error) return <ErrorView message={errorMessage(schedule.error)} onRetry={() => void schedule.refetch()} />;
    const { rules, commitments } = schedule.data;
    const today = localDateToday();
    const week = [1, 2, 3, 4, 5, 6, 7].map((day) => ({
      day,
      rows: [
        ...rules.filter((rule) => rule.dayOfWeek === day).map((rule): Row => ({
          key: `free-${rule.id}`, time: `${rule.startTime}–${rule.endTime}`, label: kindLabel[rule.kind], busy: false,
          href: { pathname: '/planner/free-time', params: { id: rule.id } },
        })),
        ...commitments.filter((item) => item.dayOfWeek === day).map((item): Row => ({
          key: `busy-${item.id}`, time: `${item.startTime}–${item.endTime}`, label: copy.busyMeta(item.title), busy: true,
          href: { pathname: '/planner/commitment', params: { id: item.id } },
        })),
      ].sort((left, right) => left.time.localeCompare(right.time)),
    })).filter(({ rows }) => rows.length > 0);
    const oneOff = commitments
      .filter((item) => item.date !== null && item.date >= today)
      .map((item): Row => ({
        key: `busy-${item.id}`,
        time: `${formatLocalDate(item.date!, { weekday: 'short', month: 'short' })} · ${item.startTime}–${item.endTime}`,
        label: item.title, busy: true,
        href: { pathname: '/planner/commitment', params: { id: item.id } },
      }));

    if (week.length === 0 && oneOff.length === 0) {
      return <ThemedText variant="small" color="textSecondary" testID="schedule-empty">{copy.scheduleEmpty}</ThemedText>;
    }
    const list = (rows: Row[]) => rows.map((row) => (
      <Pressable
        key={row.key}
        accessibilityRole="button"
        accessibilityLabel={`${row.time}, ${row.label}`}
        onPress={() => router.push(row.href)}
        style={({ pressed }) => [styles.row, { borderColor: theme.colors.separator }, pressed && styles.pressed]}
        testID={`schedule-${row.key}`}>
        <View style={[styles.marker, { backgroundColor: row.busy ? theme.colors.textTertiary : theme.colors.statusSuccess }]} />
        <ThemedText variant="body" style={styles.time}>{row.time}</ThemedText>
        <ThemedText variant="small" color="textSecondary" style={styles.label} numberOfLines={2}>{row.label}</ThemedText>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
      </Pressable>
    ));
    return (
      <>
        {week.map(({ day, rows }) => (
          <View key={day} style={styles.group}>
            <SectionLabel>{isoWeekdayName(day, locale)}</SectionLabel>
            {list(rows)}
          </View>
        ))}
        {oneOff.length > 0 ? (
          <View style={styles.group}>
            <SectionLabel>{copy.oneOffBusy}</SectionLabel>
            {list(oneOff)}
          </View>
        ) : null}
      </>
    );
  };

  return (
    <SheetScreen
      eyebrow={copy.weekSchedule}
      title={copy.weekScheduleTitle}
      description={copy.weekScheduleHint}
      footer={<Button title={copy.dismiss} variant="ghost" onPress={() => router.back()} fullWidth />}>
      <View style={styles.actions}>
        <Button title={copy.addFreeTime} variant="secondary" size="sm" onPress={() => router.push('/planner/free-time')} testID="schedule-add-free" />
        <Button title={copy.addBusyTime} variant="secondary" size="sm" onPress={() => router.push('/planner/commitment')} testID="schedule-add-busy" />
      </View>
      {content()}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  group: { gap: 4 },
  row: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8,
  },
  pressed: { opacity: 0.6 },
  marker: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  time: { minWidth: 104 },
  label: { flex: 1 },
});
