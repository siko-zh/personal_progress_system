import { t, useTranslation, enumLabel, errorMessage } from '@/lib/i18n';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { SectionHeader } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { localDateToday } from '@/lib/date';
import { useLocaleStore, localeTag } from '@/store/locale';
import type { StartSessionTarget } from '@/features/today/use-today';
import { getPlanningCopy } from './copy';
import { formatPlanningTime, planningMinutes } from './time';
import { ProposalCard } from './proposal-card';
import type { CalendarDayDto, PlanProposalDto } from './types';
import { useApplyPlanProposal, useBuildPlan, usePlanningCalendar, useRejectPlanProposal, useUnscheduleAction } from './use-planning';

function addDays(date: string, count: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + count);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function dayLabel(date: string, locale: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
}

function fullDayLabel(date: string, locale: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
}

type TimelineItem = {
  key: string;
  start: string;
  end: string;
  title: string;
  meta: string;
  kind: 'fixed' | 'action' | 'free';
  taskId?: string;
};

type CalendarViewMode = 'DAY' | 'WEEK';

function timelineItems(day: CalendarDayDto, copy: ReturnType<typeof getPlanningCopy>): TimelineItem[] {
  return [
    ...day.fixedCommitments.map((item) => ({
      key: `fixed-${item.id}`, start: item.startTime, end: item.endTime,
      title: item.title, meta: item.recurring ? copy.fixedRecurring : copy.fixed, kind: 'fixed' as const,
    })),
    ...day.scheduledActions.map((item) => ({
      key: `task-${item.id}`, start: item.scheduledStart ?? '', end: item.scheduledEnd ?? '',
      title: item.title, meta: item.minimumMinutes === item.estimatedMinutes ? copy.minimumPlan : copy.progressAction,
      kind: 'action' as const, taskId: item.id,
    })),
    ...day.freeWindows.map((item, index) => ({
      key: `free-${index}`, start: item.startTime, end: item.endTime,
      title: copy.minutesAvailable(item.durationMinutes), meta: item.preferred ? copy.preferredWindow : copy.available,
      kind: 'free' as const,
    })),
  ].sort((left, right) => (planningMinutes(left.start) ?? 0) - (planningMinutes(right.start) ?? 0));
}

function DayTimeline({ day, onStart }: { day: CalendarDayDto; onStart: (target: StartSessionTarget) => void }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const unschedule = useUnscheduleAction();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const dateLocale = localeTag(locale);
  const items = useMemo<TimelineItem[]>(() => timelineItems(day, copy), [copy, day]);

  if (items.length === 0) {
    return <ThemedText variant="small" color="textSecondary">{copy.noContext}</ThemedText>;
  }

  return <View style={styles.timeline}>
    {items.map((item) => (
      <View key={item.key} style={styles.timelineRow}>
        <ThemedText variant="caption" color="textTertiary" style={styles.time}>
          {formatPlanningTime(item.start, dateLocale)}–{formatPlanningTime(item.end, dateLocale)}
        </ThemedText>
        <View style={[styles.marker, { backgroundColor: item.kind === 'action' ? theme.colors.accentPrimary : item.kind === 'fixed' ? theme.colors.textTertiary : theme.colors.statusSuccess }]} />
        <View style={styles.itemCopy}>
          <ThemedText variant="body">{item.title}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{item.meta}</ThemedText>
          {item.taskId ? <View style={styles.actions}>
            <Button title={copy.start} size="sm" variant="secondary" onPress={() => onStart({ taskId: item.taskId })} />
            <Button title={copy.move} size="sm" variant="ghost" onPress={() => router.push({ pathname: '/planner/schedule', params: { taskId: item.taskId! } } as unknown as Href)} />
            <Button title={copy.unschedule} size="sm" variant="ghost" loading={unschedule.isPending} onPress={() => unschedule.mutate(item.taskId!)} />
          </View> : null}
        </View>
      </View>
    ))}
  </View>;
}

const HOUR_HEIGHT = 72;

function VerticalDayTimeline({ day }: { day: CalendarDayDto }) {
  const theme = useTheme();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const items = useMemo(() => timelineItems(day, copy), [copy, day]);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const isToday = day.date === localDateToday();
  const starts = items.map((item) => planningMinutes(item.start)).filter((value): value is number => value !== null);
  const ends = items.map((item) => planningMinutes(item.end)).filter((value): value is number => value !== null);
  const earliest = Math.min(...starts, isToday ? nowMinutes : 8 * 60);
  const latest = Math.max(...ends, isToday ? nowMinutes : 21 * 60);
  const startHour = Math.max(0, Math.min(8, Math.floor(earliest / 60) - 1));
  const endHour = Math.min(24, Math.max(21, Math.ceil(latest / 60) + 1));
  const axisHeight = (endHour - startHour) * HOUR_HEIGHT;
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, index) => startHour + index);

  return (
    <View style={[styles.dayAxis, { height: axisHeight }]} testID="calendar-day-axis">
      {hours.map((hour) => (
        <View key={hour} style={[styles.hourLine, { top: (hour - startHour) * HOUR_HEIGHT, borderColor: theme.colors.separator }]}>
          <ThemedText variant="caption" color="textTertiary" style={styles.hourLabel}>
            {String(hour).padStart(2, '0')}:00
          </ThemedText>
        </View>
      ))}
      {items.map((item) => {
        const start = planningMinutes(item.start);
        const end = planningMinutes(item.end);
        if (start === null || end === null || end <= start) return null;
        const top = ((start - startHour * 60) / 60) * HOUR_HEIGHT;
        const height = Math.max(34, ((end - start) / 60) * HOUR_HEIGHT - 4);
        const colors = item.kind === 'action'
          ? { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accentPrimary }
          : item.kind === 'fixed'
            ? { backgroundColor: theme.colors.backgroundElevated, borderColor: theme.colors.textTertiary }
            : { backgroundColor: theme.colors.backgroundSecondary, borderColor: theme.colors.statusSuccess };
        return (
          <Pressable
            key={item.key}
            accessibilityRole={item.taskId ? 'button' : undefined}
            accessibilityLabel={`${item.title}, ${formatPlanningTime(item.start, localeTag(locale))}–${formatPlanningTime(item.end, localeTag(locale))}`}
            disabled={!item.taskId}
            hitSlop={item.taskId ? { top: 7, bottom: 7, left: 0, right: 0 } : undefined}
            onPress={() => item.taskId && router.push({ pathname: '/planner/schedule', params: { taskId: item.taskId, date: day.date } } as unknown as Href)}
            style={[styles.calendarBlock, colors, { top, height, zIndex: item.kind === 'free' ? 1 : 3 }]}
            testID={item.taskId ? `calendar-block-${item.taskId}` : undefined}>
            <ThemedText variant="small" numberOfLines={1}>{item.title}</ThemedText>
            {height >= 52 ? <ThemedText variant="caption" color="textSecondary" numberOfLines={1}>{item.meta}</ThemedText> : null}
          </Pressable>
        );
      })}
      {isToday && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60 ? (
        <View
          accessibilityLabel={copy.currentTime}
          style={[styles.nowLine, { top: ((nowMinutes - startHour * 60) / 60) * HOUR_HEIGHT }]}
          testID="calendar-now-line">
          <View style={[styles.nowDot, { backgroundColor: theme.colors.accentPrimary }]} />
          <View style={[styles.nowRule, { backgroundColor: theme.colors.accentPrimary }]} />
        </View>
      ) : null}
      {items.length === 0 ? <ThemedText variant="small" color="textSecondary" style={styles.axisEmpty}>{copy.noContext}</ThemedText> : null}
    </View>
  );
}

function ScheduledActionControls({ day, onStart }: { day: CalendarDayDto; onStart: (target: StartSessionTarget) => void }) {
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const unschedule = useUnscheduleAction();
  if (day.scheduledActions.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeader title={copy.manageDay} />
      {day.scheduledActions.map((task) => (
        <View key={task.id} style={styles.unscheduled}>
          <View style={styles.itemCopy}>
            <ThemedText variant="body">{task.title}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">
              {formatPlanningTime(task.scheduledStart ?? '', localeTag(locale))}–{formatPlanningTime(task.scheduledEnd ?? '', localeTag(locale))}
            </ThemedText>
          </View>
          <View style={styles.actions}>
            <Button title={copy.start} size="sm" variant="secondary" onPress={() => onStart({ taskId: task.id })} />
            <Button title={copy.move} size="sm" variant="ghost" onPress={() => router.push({ pathname: '/planner/schedule', params: { taskId: task.id, date: day.date } } as unknown as Href)} />
            <Button title={copy.unschedule} size="sm" variant="ghost" loading={unschedule.isPending} onPress={() => unschedule.mutate(task.id)} />
          </View>
        </View>
      ))}
    </View>
  );
}

function WeekOverview({ days, selected, onSelect }: { days: CalendarDayDto[]; selected: string; onSelect: (date: string) => void }) {
  const theme = useTheme();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const dateLocale = localeTag(locale);
  return (
    <View style={styles.weekList} testID="calendar-week-overview">
      {days.map((day) => (
        <Pressable
          key={day.date}
          accessibilityRole="button"
          onPress={() => onSelect(day.date)}
          style={[styles.weekDay, {
            backgroundColor: day.date === selected ? theme.colors.accentFaint : theme.colors.backgroundElevated,
            borderColor: day.date === selected ? theme.colors.accentBorder : theme.colors.separator,
          }]}
          testID={`calendar-week-day-${day.date}`}>
          <View style={styles.weekDayHeader}>
            <ThemedText variant="subtitle">{dayLabel(day.date, dateLocale)}</ThemedText>
            <ThemedText variant="caption" color={day.overloaded ? 'statusWarning' : 'textTertiary'}>{copy.minutesFree(day.availableMinutes)}</ThemedText>
          </View>
          <ThemedText variant="caption" color="textSecondary">
            {copy.fixedCount(day.fixedCommitments.length)} · {copy.actionCount(day.scheduledActions.length)}
          </ThemedText>
          {day.scheduledActions.length > 0
            ? day.scheduledActions.slice(0, 2).map((task) => <ThemedText key={task.id} variant="small" numberOfLines={1}>• {task.title}</ThemedText>)
            : <ThemedText variant="small" color="textTertiary">{copy.openDay}</ThemedText>}
        </Pressable>
      ))}
    </View>
  );
}

export function PlanningView({
  compact = false,
  onStart,
  timelineTitle,
}: {
  compact?: boolean;
  onStart: (target: StartSessionTarget) => void;
  timelineTitle?: string;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const dateLocale = localeTag(locale);
  const today = localDateToday();
  const to = addDays(today, compact ? 0 : 6);
  const calendar = usePlanningCalendar(today, to);
  const [selected, setSelected] = useState(today);
  const [calendarMode, setCalendarMode] = useState<CalendarViewMode>('DAY');
  const [proposals, setProposals] = useState<PlanProposalDto[]>([]);
  const buildPlan = useBuildPlan();
  const applyProposal = useApplyPlanProposal();
  const rejectProposal = useRejectPlanProposal();

  if (calendar.isPending) return <LoadingSkeleton />;
  if (calendar.isError) return <ErrorView message={calendar.error instanceof Error ? errorMessage(calendar.error) : copy.planningFailed} onRetry={() => void calendar.refetch()} />;
  const data = calendar.data;
  if (!data || !Array.isArray(data.days)) return null;
  const day = data.days.find((item) => item.date === selected) ?? data.days[0];
  if (!day) return null;
  const selectedIndex = data.days.findIndex((item) => item.date === day.date);
  const dayPlanning = compact || calendarMode === 'DAY';

  return <View style={styles.container}>
    <View style={styles.actions}>
      {!compact ? <Button
        title={copy.planWithAi}
        size="sm"
        onPress={() => router.push({
          pathname: '/ai-plan',
          params: { date: selected, horizonDays: dayPlanning ? '1' : '7' },
        } as unknown as Href)}
        testID="plan-with-ai"
      /> : null}
      <Button
        title={dayPlanning ? copy.planMyDay : copy.buildMyWeek}
        size="sm"
        variant={compact ? 'primary' : 'secondary'}
        loading={buildPlan.isPending}
        disabled={data.unscheduledHabits.length === 0}
        onPress={() => buildPlan.mutate({
          habitIds: data.unscheduledHabits.map((habit) => habit.id),
          date: compact ? today : selected,
          horizonDays: dayPlanning ? 1 : 7,
        }, { onSuccess: setProposals })}
        testID={dayPlanning ? 'plan-my-day' : 'build-my-week'}
      />
      {!compact ? <Button title={copy.replanToday} size="sm" variant="ghost" disabled={data.unscheduledHabits.length === 0} onPress={() => buildPlan.mutate({ habitIds: data.unscheduledHabits.map((habit) => habit.id), date: selected, horizonDays: 1 }, { onSuccess: setProposals })} /> : null}
    </View>

    {proposals.length > 0 ? <View style={styles.section}>
      {proposals.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          applying={applyProposal.isPending}
          rejecting={rejectProposal.isPending}
          error={applyProposal.isError && applyProposal.error instanceof Error ? applyProposal.error : null}
          onApply={(input) => applyProposal.mutate(input, {
            onSuccess: () => setProposals((current) => current.filter((item) => item.id !== proposal.id)),
          })}
          onReject={() => rejectProposal.mutate(proposal.id, {
            onSuccess: () => setProposals((current) => current.filter((item) => item.id !== proposal.id)),
          })}
        />
      ))}
    </View> : null}

    {!compact ? (
      <SegmentedControl
        value={calendarMode}
        onChange={setCalendarMode}
        options={[{ value: 'DAY', label: copy.dayView }, { value: 'WEEK', label: copy.weekView }]}
        testID="calendar-view-mode"
      />
    ) : null}

    {compact ? (
      <View style={styles.section}>
        <SectionHeader title={timelineTitle ?? copy.todaysTimeline} />
        <DayTimeline day={day} onStart={onStart} />
      </View>
    ) : calendarMode === 'DAY' ? (
      <>
        <View style={styles.dayNavigation}>
          <Button
            title={copy.previousDay}
            size="sm"
            variant="ghost"
            disabled={selectedIndex <= 0}
            onPress={() => setSelected(data.days[selectedIndex - 1].date)}
          />
          <ThemedText variant="subtitle" style={styles.dayNavigationTitle}>{fullDayLabel(day.date, dateLocale)}</ThemedText>
          <Button
            title={copy.nextDay}
            size="sm"
            variant="ghost"
            disabled={selectedIndex >= data.days.length - 1}
            onPress={() => setSelected(data.days[selectedIndex + 1].date)}
          />
        </View>
        <VerticalDayTimeline day={day} />
        <ScheduledActionControls day={day} onStart={onStart} />
      </>
    ) : (
      <WeekOverview days={data.days} selected={day.date} onSelect={(date) => {
        setSelected(date);
        setCalendarMode('DAY');
      }} />
    )}

    {!compact ? <View style={styles.section}>
      <SectionHeader title={copy.needsTime} />
      {data.unscheduledHabits.map((habit) => (
        <View key={habit.id} style={styles.unscheduled}>
          <View style={styles.itemCopy}>
            <ThemedText variant="body">{habit.title}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">{copy.normal} {habit.normalTarget ?? '—'} · {copy.minimum} {habit.minimumTarget ?? '—'} {habit.targetUnit ? enumLabel(habit.targetUnit) : ''}</ThemedText>
          </View>
          <Button title={copy.schedule} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/planner/schedule', params: { habitId: habit.id, date: selected } } as unknown as Href)} />
        </View>
      ))}
      {data.unscheduledTasks.map((task) => (
        <View key={task.id} style={styles.unscheduled}>
          <View style={styles.itemCopy}><ThemedText variant="body">{task.title}</ThemedText><ThemedText variant="caption" color="textTertiary">{task.estimatedMinutes ?? '—'}{" "}{t("min")}</ThemedText></View>
          <Button title={copy.schedule} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/planner/schedule', params: { taskId: task.id, date: selected } } as unknown as Href)} />
        </View>
      ))}
      {data.unscheduledHabits.length === 0 && data.unscheduledTasks.length === 0 ? <ThemedText variant="small" color="textSecondary">{copy.allScheduled}</ThemedText> : null}
    </View> : null}

    <View style={styles.actions}>
      <Button title={copy.addCommitment} variant="secondary" size="sm" onPress={() => router.push({ pathname: '/planner/commitment', params: { date: selected } } as unknown as Href)} />
      <Button title={copy.setAvailability} variant="ghost" size="sm" onPress={() => router.push('/ai-availability')} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 20 }, section: { gap: 10 }, timeline: { gap: 12 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  time: { width: 76, paddingTop: 2 }, marker: { width: 4, minHeight: 38, borderRadius: 2 },
  itemCopy: { flex: 1, gap: 2 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unscheduled: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  dayNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dayNavigationTitle: { flex: 1, textAlign: 'center', textTransform: 'capitalize' },
  dayAxis: { position: 'relative', overflow: 'hidden' },
  hourLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth },
  hourLabel: { width: 52, marginTop: -8 },
  calendarBlock: { position: 'absolute', left: 62, right: 0, borderLeftWidth: 3, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  nowLine: { position: 'absolute', left: 52, right: 0, height: 18, flexDirection: 'row', alignItems: 'center', gap: 5, zIndex: 2 },
  nowDot: { width: 9, height: 9, borderRadius: 5 },
  nowRule: { height: 2, flex: 1 },
  axisEmpty: { position: 'absolute', left: 62, top: 20 },
  weekList: { gap: 10 },
  weekDay: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 14, gap: 5 },
  weekDayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
});
