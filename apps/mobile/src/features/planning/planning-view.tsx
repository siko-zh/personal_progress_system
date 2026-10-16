import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { SectionHeader } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { formatLocalDate, localDateToday } from '@/lib/date';
import { hapticSuccess } from '@/lib/haptics';
import { localDateOf, localTimeOf, timeOfDay } from '@/local-data/time';
import { useLocaleStore, localeTag } from '@/store/locale';
import type { StartSessionTarget } from '@/features/today/use-today';
import { habitTargetMeta } from '@/features/habits/target-label';
import { getPlanningCopy } from './copy';
import {
  axisMinuteAt,
  DAY_AXIS,
  dayAxisHeight,
  dayAxisTop,
  formatPlanningTime,
  PLACE_STEP_MINUTES,
  planningMinutes,
} from './time';
import { ProposalCard } from './proposal-card';
import type { CalendarDayDto, PlanProposalDto } from './types';
import { DraggableBlock } from './draggable-block';
import { useApplyPlanProposal, useBuildPlan, usePlaceAction, usePlanningCalendar, usePlanningToday, useRejectPlanProposal, useUnscheduleAction } from './use-planning';

function addDays(date: string, count: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + count);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function dayLabel(date: string, locale: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
}


type TimelineItem = {
  key: string;
  start: string;
  end: string;
  title: string;
  meta: string;
  kind: 'fixed' | 'action' | 'free';
  taskId?: string;
  commitmentId?: string;
};

type CalendarViewMode = 'DAY' | 'WEEK';

function timelineItems(day: CalendarDayDto, copy: ReturnType<typeof getPlanningCopy>, timezone: string): TimelineItem[] {
  return [
    ...day.fixedCommitments.map((item) => ({
      key: `fixed-${item.id}`, start: item.startTime, end: item.endTime,
      title: item.title, meta: item.recurring ? copy.fixedRecurring : copy.fixed, kind: 'fixed' as const, commitmentId: item.id,
    })),
    ...day.scheduledActions.map((item) => ({
      key: `task-${item.id}`,
      start: item.scheduledStart ? localTimeOf(item.scheduledStart, timezone) : '',
      end: item.scheduledEnd ? localTimeOf(item.scheduledEnd, timezone) : '',
      title: item.title,
      meta: day.outsideFreeTime.includes(item.id)
        ? copy.outsideFreeTime
        : item.minimumMinutes === item.estimatedMinutes ? copy.minimumPlan : copy.progressAction,
      kind: 'action' as const, taskId: item.id,
    })),
    ...day.freeWindows.map((item, index) => ({
      key: `free-${index}`, start: item.startTime, end: item.endTime,
      title: copy.minutesAvailable(item.durationMinutes), meta: item.preferred ? copy.preferredWindow : copy.available,
      kind: 'free' as const,
    })),
  ].sort((left, right) => (planningMinutes(left.start) ?? 0) - (planningMinutes(right.start) ?? 0));
}

function DayTimeline({ day, onStart, timezone }: { day: CalendarDayDto; onStart: (target: StartSessionTarget) => void; timezone: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const unschedule = useUnscheduleAction();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const dateLocale = localeTag(locale);
  const items = useMemo<TimelineItem[]>(() => timelineItems(day, copy, timezone), [copy, day, timezone]);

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

const NOW_LINE_HEIGHT = 18;

/**
 * Where on the pressed view the press landed. Native press events carry
 * `locationY`; on web `onPress` gets the DOM click, which has `offsetY`
 * instead, and a keyboard click (`detail` 0) has no point at all.
 */
function pressY(event: GestureResponderEvent): number | undefined {
  const native = event.nativeEvent as { locationY?: number; offsetY?: number; detail?: number };
  if (Number.isFinite(native.locationY)) return native.locationY;
  return native.detail ? native.offsetY : undefined;
}

function VerticalDayTimeline({
  day,
  now,
  timezone,
  onPlaceAt,
}: {
  day: CalendarDayDto;
  now: string;
  timezone: string;
  /** Tapping an empty spot offers to put a habit or task at that time. */
  onPlaceAt?: (time: string) => void;
}) {
  const theme = useTheme();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const place = usePlaceAction();
  const [moveError, setMoveError] = useState<string | null>(null);
  const items = useMemo(() => timelineItems(day, copy, timezone), [copy, day, timezone]);
  const nowMinutes = planningMinutes(localTimeOf(now, timezone)) ?? 0;
  const isToday = day.date === localDateOf(now, timezone);
  const starts = items.map((item) => planningMinutes(item.start)).filter((value): value is number => value !== null);
  const ends = items.map((item) => planningMinutes(item.end)).filter((value): value is number => value !== null);
  const earliest = Math.min(...starts, isToday ? nowMinutes : 8 * 60);
  const latest = Math.max(...ends, isToday ? nowMinutes : 21 * 60);
  const startHour = Math.max(0, Math.min(8, Math.floor(earliest / 60) - 1));
  const endHour = Math.min(24, Math.max(21, Math.ceil(latest / 60) + 1));
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, index) => startHour + index);
  // The rule is centred in its row, so the row starts half a row above the current minute.
  const nowTop = dayAxisTop(nowMinutes, startHour) - NOW_LINE_HEIGHT / 2;
  // A screen reader press has no point: offer the next quarter hour today, else the morning.
  const fallbackMinute = isToday
    ? Math.ceil(nowMinutes / PLACE_STEP_MINUTES) * PLACE_STEP_MINUTES
    : 9 * 60;
  const placeAt = (y: number | undefined) => {
    const minute = Number.isFinite(y)
      ? axisMinuteAt(y!, startHour, endHour)
      : Math.min(Math.max(fallbackMinute, startHour * 60), endHour * 60 - PLACE_STEP_MINUTES);
    onPlaceAt?.(timeOfDay(minute));
  };
  // A dragged block keeps its length; the move is checked like any manual placement.
  const moveTo = (taskId: string, startTime: string) =>
    place.mutateAsync({ taskId, date: day.date, startTime }).then(
      () => {
        setMoveError(null);
        void hapticSuccess();
      },
      (error: unknown) => setMoveError(error instanceof Error ? errorMessage(error) : copy.couldNotPlace),
    );

  return (
    <>
    {moveError ? (
      <ThemedText variant="small" color="statusError" accessibilityLiveRegion="polite" testID="calendar-move-error">
        {moveError}
      </ThemedText>
    ) : null}
    <View style={[styles.dayAxis, { height: dayAxisHeight(startHour, endHour) }]} testID="calendar-day-axis">
      {onPlaceAt ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.placeOnDay}
          onPress={(event) => placeAt(pressY(event))}
          style={styles.placeLayer}
          testID="calendar-place-layer"
        />
      ) : null}
      {hours.map((hour) => (
        <View key={hour} style={[styles.hourLine, { top: dayAxisTop(hour * 60, startHour), borderColor: theme.colors.separator }]} testID={`calendar-hour-${hour}`}>
          <ThemedText variant="caption" color="textTertiary" style={styles.hourLabel}>
            {String(hour).padStart(2, '0')}:00
          </ThemedText>
        </View>
      ))}
      {items.map((item) => {
        const start = planningMinutes(item.start);
        const end = planningMinutes(item.end);
        if (start === null || end === null || end <= start) return null;
        const top = dayAxisTop(start, startHour);
        const height = Math.max(34, ((end - start) / 60) * DAY_AXIS.hourHeight - 4);
        const colors = item.kind === 'action'
          ? { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accentPrimary }
          : item.kind === 'fixed'
            ? { backgroundColor: theme.colors.backgroundElevated, borderColor: theme.colors.textTertiary }
            : { backgroundColor: theme.colors.backgroundSecondary, borderColor: theme.colors.statusSuccess };
        const label = `${item.title}, ${formatPlanningTime(item.start, localeTag(locale))}–${formatPlanningTime(item.end, localeTag(locale))}`;
        const body = (
          <>
            <ThemedText variant="small" numberOfLines={1}>{item.title}</ThemedText>
            {height >= 52 ? <ThemedText variant="caption" color="textSecondary" numberOfLines={1}>{item.meta}</ThemedText> : null}
          </>
        );
        const blockStyle = [styles.calendarBlock, colors, { top, height, zIndex: item.kind === 'free' ? 1 : 3 }];
        if (item.commitmentId) {
          // Busy time opens for a change instead of letting the tap through.
          const commitmentId = item.commitmentId;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => router.push({ pathname: '/planner/commitment', params: { id: commitmentId } })}
              style={blockStyle}
              testID={`calendar-busy-${commitmentId}`}>
              {body}
            </Pressable>
          );
        }
        if (!item.taskId) {
          // Free time lets a tap through to the placing layer.
          return (
            <View key={item.key} accessibilityLabel={label} style={[blockStyle, item.kind === 'free' && styles.passThrough]}>
              {body}
            </View>
          );
        }
        const taskId = item.taskId;
        return (
          <DraggableBlock
            key={item.key}
            taskId={taskId}
            title={item.title}
            startMinutes={start}
            endMinutes={end}
            style={blockStyle}
            accessibilityLabel={label}
            onOpen={() => router.push({ pathname: '/planner/schedule', params: { taskId, date: day.date } } as unknown as Href)}
            onMove={(startTime) => moveTo(taskId, startTime)}>
            {body}
          </DraggableBlock>
        );
      })}
      {isToday && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60 ? (
        <View
          accessibilityLabel={copy.currentTime}
          style={[styles.nowLine, { top: nowTop }]}
          testID="calendar-now-line">
          <View style={[styles.nowDot, { backgroundColor: theme.colors.accentPrimary }]} />
          <View style={[styles.nowRule, { backgroundColor: theme.colors.accentPrimary }]} />
        </View>
      ) : null}
      {items.length === 0 ? (
        <View style={styles.axisEmpty}>
          <ThemedText variant="small" color="textSecondary">{copy.noContext}</ThemedText>
        </View>
      ) : null}
    </View>
    </>
  );
}

function ScheduledActionControls({ day, onStart, timezone }: { day: CalendarDayDto; onStart: (target: StartSessionTarget) => void; timezone: string }) {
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
              {formatPlanningTime(task.scheduledStart ?? '', localeTag(locale), timezone)}–{formatPlanningTime(task.scheduledEnd ?? '', localeTag(locale), timezone)}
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
  excludeTaskIds = [],
}: {
  compact?: boolean;
  onStart: (target: StartSessionTarget) => void;
  timelineTitle?: string;
  /** Today already presents Now/Next elsewhere; do not repeat them in Later. */
  excludeTaskIds?: readonly string[];
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const localToday = usePlanningToday();
  const today = localToday.data ?? localDateToday();
  const to = addDays(today, compact ? 0 : 6);
  const calendar = usePlanningCalendar(today, to);
  const [selected, setSelected] = useState<string | null>(null);
  const [calendarMode, setCalendarMode] = useState<CalendarViewMode>('DAY');
  const [proposals, setProposals] = useState<PlanProposalDto[]>([]);
  const buildPlan = useBuildPlan();
  const applyProposal = useApplyPlanProposal();
  const rejectProposal = useRejectPlanProposal();

  if (localToday.isPending || calendar.isPending) return <LoadingSkeleton />;
  if (localToday.isError) return <ErrorView message={localToday.error instanceof Error ? errorMessage(localToday.error) : copy.planningFailed} onRetry={() => void localToday.refetch()} />;
  if (calendar.isError) return <ErrorView message={calendar.error instanceof Error ? errorMessage(calendar.error) : copy.planningFailed} onRetry={() => void calendar.refetch()} />;
  const data = calendar.data;
  if (!data || !Array.isArray(data.days)) return null;
  const day = data.days.find((item) => item.date === (selected ?? today)) ?? data.days[0];
  if (!day) return null;
  const selectedIndex = data.days.findIndex((item) => item.date === day.date);
  const dayPlanning = compact || calendarMode === 'DAY';

  const needsAvailability = !data.hasAvailability;

  // On Today (compact) only the timeline shows; its actions are rows in TodayPlanningActions.
  return <View style={styles.container}>
    {!compact && needsAvailability && data.unscheduledHabits.length > 0 ? (
      <View style={styles.section} testID="planning-needs-availability">
        <ThemedText variant="subtitle">{copy.availabilityFirst}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{copy.availabilityFirstHint}</ThemedText>
        <View style={styles.actions}>
          <Button
            title={copy.setFreeTime}
            size="sm"
            variant="secondary"
            onPress={() => router.push('/schedule')}
            testID="planning-set-availability"
          />
        </View>
      </View>
    ) : null}
    {compact || needsAvailability ? null : <View style={styles.actions}>
      <Button
        title={dayPlanning ? copy.planMyDay : copy.buildMyWeek}
        size="sm"
        variant="secondary"
        loading={buildPlan.isPending}
        disabled={data.unscheduledHabits.length === 0}
        onPress={() => buildPlan.mutate({
          habitIds: data.unscheduledHabits.map((habit) => habit.id),
          date: day.date,
          horizonDays: dayPlanning ? 1 : 7,
        }, { onSuccess: setProposals })}
        testID={dayPlanning ? 'plan-my-day' : 'build-my-week'}
      />
      {!compact ? <Button title={copy.replanToday} size="sm" variant="ghost" disabled={data.unscheduledHabits.length === 0} onPress={() => buildPlan.mutate({ habitIds: data.unscheduledHabits.map((habit) => habit.id), date: day.date, horizonDays: 1 }, { onSuccess: setProposals })} /> : null}
    </View>}

    {proposals.length > 0 ? <View style={styles.section}>
      {proposals.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          applying={applyProposal.isPending}
          rejecting={rejectProposal.isPending}
          error={applyProposal.isError && applyProposal.error instanceof Error ? applyProposal.error : null}
          onApply={(input) => applyProposal.mutate({ proposal, input }, {
            onSuccess: () => setProposals((current) => current.filter((item) => item.id !== proposal.id)),
          })}
          onReject={() => rejectProposal.mutate(proposal, {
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
        <DayTimeline day={{ ...day, scheduledActions: day.scheduledActions.filter((task) => !excludeTaskIds.includes(task.id)) }} onStart={onStart} timezone={data.timezone} />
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
          <ThemedText variant="subtitle" style={styles.dayNavigationTitle}>{formatLocalDate(day.date, { weekday: 'long' })}</ThemedText>
          <Button
            title={copy.nextDay}
            size="sm"
            variant="ghost"
            disabled={selectedIndex >= data.days.length - 1}
            onPress={() => setSelected(data.days[selectedIndex + 1].date)}
          />
        </View>
        <ThemedText variant="caption" color="textTertiary" style={styles.placeHint}>{copy.tapToPlace}</ThemedText>
        <VerticalDayTimeline
          day={day}
          now={data.now}
          timezone={data.timezone}
          onPlaceAt={(time) =>
            router.push({ pathname: '/planner/place', params: { date: day.date, time } } as unknown as Href)
          }
        />
        <ScheduledActionControls day={day} onStart={onStart} timezone={data.timezone} />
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
            {habitTargetMeta(habit, 'usually') ? (
              <ThemedText variant="caption" color="textTertiary">{habitTargetMeta(habit, 'usually')}</ThemedText>
            ) : null}
          </View>
          <Button title={copy.schedule} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/planner/schedule', params: { habitId: habit.id, date: day.date } } as unknown as Href)} />
        </View>
      ))}
      {data.unscheduledTasks.map((task) => (
        <View key={task.id} style={styles.unscheduled}>
          <View style={styles.itemCopy}><ThemedText variant="body">{task.title}</ThemedText>{task.estimatedMinutes != null ? <ThemedText variant="caption" color="textTertiary">{t("{{0}} min", task.estimatedMinutes)}</ThemedText> : null}</View>
          <Button title={copy.schedule} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/planner/schedule', params: { taskId: task.id, date: day.date } } as unknown as Href)} />
        </View>
      ))}
      {data.unscheduledHabits.length === 0 && data.unscheduledTasks.length === 0 ? <ThemedText variant="small" color="textSecondary">{copy.allScheduled}</ThemedText> : null}
    </View> : null}

    {compact ? null : <View style={styles.actions}>
      <Button title={copy.addCommitment} variant="secondary" size="sm" onPress={() => router.push({ pathname: '/planner/commitment', params: { date: day.date } } as unknown as Href)} />
      <Button title={copy.setAvailability} variant="ghost" size="sm" onPress={() => router.push('/schedule')} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 20 }, section: { gap: 10 }, timeline: { gap: 12 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  time: { width: 76, paddingTop: 2 }, marker: { width: 4, minHeight: 38, borderRadius: 2 },
  itemCopy: { flex: 1, gap: 2 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unscheduled: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  dayNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dayNavigationTitle: { flex: 1, textAlign: 'center' },
  dayAxis: { position: 'relative', overflow: 'hidden' },
  hourLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth, pointerEvents: 'none' },
  hourLabel: { width: 52, marginTop: -DAY_AXIS.labelOffset },
  calendarBlock: { position: 'absolute', left: 62, right: 0, borderLeftWidth: 3, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  nowLine: { position: 'absolute', left: 52, right: 0, height: NOW_LINE_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 5, zIndex: 2, pointerEvents: 'none' },
  nowDot: { width: 9, height: 9, borderRadius: 5 },
  nowRule: { height: 2, flex: 1 },
  axisEmpty: { position: 'absolute', left: 62, top: DAY_AXIS.inset + 20, pointerEvents: 'none' },
  placeLayer: { position: 'absolute', left: 62, right: 0, top: 0, bottom: 0 },
  passThrough: { pointerEvents: 'none' },
  placeHint: { textAlign: 'center' },
  weekList: { gap: 10 },
  weekDay: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 14, gap: 5 },
  weekDayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
});
