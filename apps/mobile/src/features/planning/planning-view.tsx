import { countOf, errorMessage, formatMinutes, useTranslation } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { Fragment, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useRouter, type Href } from 'expo-router';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { SectionHeader, TrackTag } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { formatDateRange, formatLocalDate, isoWeekdayShort, localDateToday } from '@/lib/date';
import { hapticSuccess } from '@/lib/haptics';
import type { TrackColorKey } from '@/local-data/track-colors';
import { isoDayOfWeek, localDateOf, localTimeOf, timeOfDay } from '@/local-data/time';
import { useLocaleStore, localeTag } from '@/store/locale';
import { habitTargetMeta } from '@/features/habits/target-label';
import { trackColors } from '@/theme/track-color';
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
import { PlanProposalCard } from './proposal-card';
import type { CalendarDayDto, PlanProposalDto, TrackRefDto, UnscheduledHabitDto } from './types';
import { DraggableBlock } from './draggable-block';
import { useCalendarScroll } from './calendar-scroll';
import { useBuildPlan, usePlaceAction, usePlanningCalendar, usePlanningToday } from './use-planning';

function addDays(date: string, count: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + count);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text;
}

/** Merges overlapping minute intervals so busy time is not double-counted. */
function mergedMinutes(intervals: { start: number; end: number }[]): number {
  const valid = intervals
    .filter((interval) => interval.end > interval.start)
    .sort((left, right) => left.start - right.start);
  let total = 0;
  let currentEnd = -1;
  for (const interval of valid) {
    if (interval.start >= currentEnd) {
      total += interval.end - interval.start;
      currentEnd = interval.end;
    } else if (interval.end > currentEnd) {
      total += interval.end - currentEnd;
      currentEnd = interval.end;
    }
  }
  return total;
}

function actionEndTime(
  task: Pick<CalendarDayDto['scheduledActions'][number], 'scheduledStart' | 'scheduledEnd'>,
  timezone: string,
): string {
  if (!task.scheduledEnd) return '';
  if (
    task.scheduledStart &&
    localDateOf(task.scheduledEnd, timezone) > localDateOf(task.scheduledStart, timezone)
  ) {
    return '24:00';
  }
  return localTimeOf(task.scheduledEnd, timezone);
}

function actionDurationMinutes(task: CalendarDayDto['scheduledActions'][number], timezone: string): number {
  const start = task.scheduledStart ? planningMinutes(task.scheduledStart, timezone) : null;
  const endLabel = actionEndTime(task, timezone);
  const end = endLabel ? planningMinutes(endLabel) : null;
  if (start !== null && end !== null && end > start) return end - start;
  return task.estimatedMinutes ?? 0;
}

function daySummary(day: CalendarDayDto, timezone: string) {
  const busy = mergedMinutes(
    day.fixedCommitments.flatMap((commitment) => {
      const start = planningMinutes(commitment.startTime);
      const end = planningMinutes(commitment.endTime);
      return start !== null && end !== null ? [{ start, end }] : [];
    }),
  );
  const planned = day.scheduledActions.reduce((sum, task) => sum + actionDurationMinutes(task, timezone), 0);
  return { free: day.availableMinutes, busy, planned };
}

type TimelineItem = {
  key: string;
  start: string;
  end: string;
  title: string;
  durationMinutes: number;
  kind: 'fixed' | 'action' | 'free';
  status?: string;
  outsideFreeTime?: boolean;
  taskId?: string;
  commitmentId?: string;
  track?: TrackRefDto;
};

type CalendarViewMode = 'DAY' | 'WEEK';

function timelineItems(day: CalendarDayDto, timezone: string, tracks: Record<string, TrackRefDto>): TimelineItem[] {
  return [
    ...day.freeWindows.map((item, index) => ({
      key: `free-${index}`,
      start: item.startTime,
      end: item.endTime,
      title: '',
      durationMinutes: item.durationMinutes,
      kind: 'free' as const,
    })),
    ...day.fixedCommitments.map((item) => {
      const start = planningMinutes(item.startTime) ?? 0;
      const end = planningMinutes(item.endTime) ?? 0;
      return {
        key: `fixed-${item.id}`,
        start: item.startTime,
        end: item.endTime,
        title: item.title,
        durationMinutes: Math.max(0, end - start),
        kind: 'fixed' as const,
        commitmentId: item.id,
      };
    }),
    ...day.scheduledActions.map((item) => ({
      key: `task-${item.id}`,
      start: item.scheduledStart ? localTimeOf(item.scheduledStart, timezone) : '',
      end: actionEndTime(item, timezone),
      title: item.title,
      durationMinutes: actionDurationMinutes(item, timezone),
      kind: 'action' as const,
      status: item.status,
      outsideFreeTime: day.outsideFreeTime.includes(item.id),
      taskId: item.id,
      track: item.goalId ? tracks[item.goalId] : undefined,
    })),
  ].sort((left, right) => (planningMinutes(left.start) ?? 0) - (planningMinutes(right.start) ?? 0));
}

const NOW_LINE_HEIGHT = 18;
const BLOCK_EDGE = 3;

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

function DaySummaryStrip({
  free,
  busy,
  planned,
}: {
  free: number;
  busy: number;
  planned: number;
}) {
  const theme = useTheme();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  // Three cells on a narrow phone: «10 ч 45 мин» has to fit on one line.
  const compact = useWindowDimensions().width < 360;
  const cell = [styles.summaryCell, compact && styles.summaryCellCompact];
  const value = [styles.tabular, compact && styles.summaryValueCompact];

  return (
    <View
      testID="calendar-summary"
      style={[
        styles.summaryCard,
        cardSurface(theme),
      ]}>
      <View style={cell} testID="calendar-summary-free">
        <ThemedText variant="caption" color="textSecondary">{copy.freeSummary}</ThemedText>
        <ThemedText variant="section" color={free > 0 ? 'statusSuccess' : 'textSecondary'} numberOfLines={1} adjustsFontSizeToFit style={value}>
          {formatMinutes(free)}
        </ThemedText>
      </View>
      <View style={[...cell, styles.summaryDivider, { borderLeftColor: theme.colors.separator }]} testID="calendar-summary-busy">
        <ThemedText variant="caption" color="textSecondary">{copy.busySummary}</ThemedText>
        <ThemedText variant="section" numberOfLines={1} adjustsFontSizeToFit style={value}>
          {formatMinutes(busy)}
        </ThemedText>
      </View>
      <View style={[...cell, styles.summaryDivider, { borderLeftColor: theme.colors.separator }]} testID="calendar-summary-planned">
        <ThemedText variant="caption" color="textSecondary">{copy.plannedSummary}</ThemedText>
        <ThemedText variant="section" numberOfLines={1} adjustsFontSizeToFit style={value}>
          {formatMinutes(planned)}
        </ThemedText>
      </View>
    </View>
  );
}

function DayStrip({
  days,
  selected,
  today,
  onSelect,
}: {
  days: CalendarDayDto[];
  selected: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.dayStrip} testID="calendar-day-strip">
      {days.map((item) => {
        const isSelected = item.date === selected;
        const isToday = item.date === today;
        const weekday = capitalize(isoWeekdayShort(isoDayOfWeek(item.date)));
        const dayNum = Number(item.date.slice(8, 10));
        return (
          <Pressable
            key={item.date}
            accessibilityRole="button"
            accessibilityLabel={formatLocalDate(item.date, { weekday: 'long' })}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(item.date)}
            style={styles.dayStripItem}
            testID={`calendar-day-${item.date}`}>
            <ThemedText variant="micro" color={isSelected || isToday ? 'accentPrimary' : 'textTertiary'}>
              {weekday}
            </ThemedText>
            <View
              style={[
                styles.dayCircle,
                isSelected && { backgroundColor: theme.colors.accentPrimary },
              ]}>
              <ThemedText
                variant="body"
                color={isSelected ? 'accentContrast' : isToday ? 'accentPrimary' : 'textPrimary'}
                style={styles.dayNumber}>
                {dayNum}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function VerticalDayTimeline({
  day,
  now,
  timezone,
  tracks,
  onPlaceAt,
}: {
  day: CalendarDayDto;
  tracks: Record<string, TrackRefDto>;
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
  const scroll = useCalendarScroll();
  const nowRef = useRef<View>(null);
  // The day the current time was already brought into view for.
  const revealedDay = useRef<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const items = useMemo(() => timelineItems(day, timezone, tracks), [day, timezone, tracks]);
  const nowTime = localTimeOf(now, timezone);
  const nowMinutes = planningMinutes(nowTime) ?? 0;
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
    <View style={styles.section}>
      <SectionHeader
        title={copy.daySchedule}
        meta={copy.fromHour(`${String(startHour).padStart(2, '0')}:00`)}
      />
      <ThemedText variant="caption" color="textTertiary">{copy.tapToPlace}</ThemedText>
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
          <View key={hour} style={[styles.hourLine, { top: dayAxisTop(hour * 60, startHour) }]} testID={`calendar-hour-${hour}`}>
            <ThemedText variant="small" color="textTertiary" style={styles.hourLabel}>
              {String(hour).padStart(2, '0')}:00
            </ThemedText>
            <View style={[styles.hourRule, { backgroundColor: theme.colors.separator }]} />
          </View>
        ))}
        {items.map((item) => {
          const start = planningMinutes(item.start);
          const end = planningMinutes(item.end);
          if (start === null || end === null || end <= start) return null;
          const top = dayAxisTop(start, startHour);
          const rawHeight = ((end - start) / 60) * DAY_AXIS.hourHeight - 4;
          const height = item.kind === 'free' ? Math.max(14, rawHeight) : Math.max(34, rawHeight);
          const track = item.track ? { ...item.track, ...trackColors(theme.colors, item.track.color) } : null;
          const isCurrent =
            item.kind === 'action' &&
            isToday &&
            start <= nowMinutes &&
            nowMinutes < end &&
            item.status !== 'COMPLETED' &&
            item.status !== 'SKIPPED';
          const isCompleted = item.kind === 'action' && item.status === 'COMPLETED';
          const rangeLabel = `${formatPlanningTime(item.start, localeTag(locale))}–${formatPlanningTime(item.end, localeTag(locale))}`;

          if (item.kind === 'free') {
            // Skip tiny transitions (< ~25 min) where no label fits: tapping the timeline still works.
            if (rawHeight < 22) return null;
            const freeText = copy.freeBlock(formatMinutes(item.durationMinutes));
            return (
              <View
                key={item.key}
                accessibilityLabel={`${freeText}, ${rangeLabel}`}
                style={[
                  styles.calendarBlock,
                  styles.freeBlock,
                  {
                    top,
                    height,
                    backgroundColor: theme.colors.backgroundElevated,
                    borderColor: theme.colors.statusSuccess,
                    borderRadius: theme.radius.sm,
                    zIndex: 1,
                  },
                  styles.passThrough,
                ]}>
                <ThemedText variant="caption" color="statusSuccess" style={styles.semibold} numberOfLines={1}>
                  {freeText}
                </ThemedText>
              </View>
            );
          }

          if (item.kind === 'fixed' && item.commitmentId) {
            const commitmentId = item.commitmentId;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${copy.busyTag}, ${rangeLabel}`}
                onPress={() => router.push({ pathname: '/planner/commitment', params: { id: commitmentId } })}
                style={[
                  styles.calendarBlock,
                  {
                    top,
                    height,
                    backgroundColor: theme.colors.backgroundSecondary,
                    borderBottomColor: theme.colors.separator,
                    borderBottomWidth: BLOCK_EDGE,
                    borderRadius: theme.radius.sm,
                    zIndex: 2,
                  },
                ]}
                testID={`calendar-busy-${commitmentId}`}>
                <View style={styles.blockRow}>
                  <ThemedText variant="small" color="textSecondary" numberOfLines={1} style={styles.blockTitle}>
                    {item.title}
                  </ThemedText>
                  <ThemedText variant="caption" color="textSecondary" numberOfLines={1} style={styles.blockEdge}>
                    {copy.busyTag}
                  </ThemedText>
                </View>
              </Pressable>
            );
          }

          if (!item.taskId) return null;
          const taskId = item.taskId;
          const label = `${item.title}${track ? `, ${track.title}` : ''}, ${rangeLabel}`;
          // The edge is a bottom border so it stays inside the time-based height.
          const face = isCurrent
            ? { fill: theme.colors.accentHeroSurface, edge: theme.colors.accentHeroEdge, on: theme.colors.accentHeroText }
            : track
              ? { fill: track.fill, edge: track.edge, on: track.on }
              : { fill: theme.colors.accentSoft, edge: theme.colors.accentBorder, on: theme.colors.textPrimary };
          const onFill = { color: face.on };
          const blockStyle = [
            styles.calendarBlock,
            {
              top,
              height,
              backgroundColor: face.fill,
              borderBottomColor: face.edge,
              borderBottomWidth: BLOCK_EDGE,
              borderRadius: theme.radius.sm,
              zIndex: 3,
            },
          ];

          // Two title lines only where they fit above the edge, with or without the note below.
          const showOutside = !isCurrent && item.outsideFreeTime && height >= 52;
          const titleLines = height >= (showOutside ? 58 : 44) ? 2 : 1;

          return (
            <DraggableBlock
              key={item.key}
              taskId={taskId}
              title={item.title}
              startMinutes={start}
              endMinutes={end}
              style={blockStyle}
              textColor={face.on}
              accessibilityLabel={label}
              onOpen={() => router.push({ pathname: '/planner/schedule', params: { taskId, date: day.date } } as unknown as Href)}
              onMove={(startTime) => moveTo(taskId, startTime)}>
              <View style={styles.blockRow}>
                {isCompleted ? (
                  <ThemedText variant="small" style={[styles.blockMark, onFill]}>✓</ThemedText>
                ) : null}
                <ThemedText variant="small" numberOfLines={titleLines} style={[styles.blockTitle, onFill]}>
                  {item.title}
                </ThemedText>
                {isCurrent ? (
                  <ThemedText variant="caption" numberOfLines={1} style={[styles.blockTrack, onFill]}>
                    {copy.nowTag}
                  </ThemedText>
                ) : track ? (
                  <ThemedText variant="caption" numberOfLines={1} style={[styles.blockTrack, onFill]}>
                    {track.title}
                  </ThemedText>
                ) : null}
              </View>
              {showOutside ? (
                <ThemedText variant="caption" numberOfLines={1} style={onFill}>
                  {copy.outsideFreeTime}
                </ThemedText>
              ) : null}
            </DraggableBlock>
          );
        })}
        {isToday && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60 ? (
          <View
            ref={nowRef}
            accessibilityLabel={copy.currentTime}
            style={[styles.nowLine, { top: nowTop }]}
            onLayout={() => {
              // Opening today scrolls to the current time once, not on every minute.
              if (revealedDay.current === day.date) return;
              revealedDay.current = day.date;
              scroll?.reveal(nowRef.current);
            }}
            testID="calendar-now-line">
            <View style={[styles.nowPill, { backgroundColor: theme.colors.accentPrimary }]}>
              <ThemedText variant="caption" color="accentContrast" style={styles.nowPillText}>
                {nowTime}
              </ThemedText>
            </View>
            <View style={[styles.nowRule, { backgroundColor: theme.colors.accentPrimary }]} />
          </View>
        ) : null}
        {items.length === 0 ? (
          <View style={styles.axisEmpty}>
            <ThemedText variant="small" color="textSecondary">{copy.noContext}</ThemedText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function TaskTrackTag({ goalId, tracks }: { goalId: string | null; tracks: Record<string, TrackRefDto> }) {
  const track = goalId ? tracks[goalId] : undefined;
  return track ? <TrackTag name={track.title} color={track.color} /> : null;
}

function habitAmountLabel(habit: UnscheduledHabitDto): string | null {
  if (habit.targetUnit === 'MINUTES' && habit.normalTarget != null) {
    return formatMinutes(habit.normalTarget);
  }
  return habitTargetMeta(habit, 'usually');
}

function WeekOverview({
  days,
  today,
  timezone,
  tracks,
  onSelect,
}: {
  days: CalendarDayDto[];
  today: string;
  timezone: string;
  tracks: Record<string, TrackRefDto>;
  onSelect: (date: string) => void;
}) {
  const theme = useTheme();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);

  return (
    <View style={styles.section} testID="calendar-week-overview">
      <SectionHeader title={copy.weekDays} meta={countOf(days.length, 'day')} />
      <View
        style={[
          styles.card,
          styles.weekCard,
          cardSurface(theme),
        ]}>
        {days.map((day, index) => {
          const isToday = day.date === today;
          const summary = daySummary(day, timezone);
          const byTrack = new Map<string, { color: TrackColorKey | null; minutes: number }>();
          for (const task of day.scheduledActions) {
            const minutes = actionDurationMinutes(task, timezone);
            if (minutes <= 0) continue;
            const key = task.goalId ?? '_none';
            const existing = byTrack.get(key);
            byTrack.set(key, {
              color: task.goalId && tracks[task.goalId] ? tracks[task.goalId].color : null,
              minutes: (existing?.minutes ?? 0) + minutes,
            });
          }
          const trackSegments = [...byTrack.entries()];
          const totalBar = summary.busy + summary.planned + summary.free;
          const totalBlocks = day.scheduledActions.length;
          const doneBlocks = day.scheduledActions.filter((task) => task.status === 'COMPLETED').length;
          const statusLine =
            totalBlocks === 0
              ? copy.openDay
              : day.date <= today
                ? copy.doneOf(doneBlocks, totalBlocks)
                : countOf(totalBlocks, 'block');
          const weekday = capitalize(isoWeekdayShort(isoDayOfWeek(day.date)));
          const dayNum = Number(day.date.slice(8, 10));

          return (
            <Fragment key={day.date}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={formatLocalDate(day.date, { weekday: 'long' })}
                onPress={() => onSelect(day.date)}
                style={styles.weekRow}
                testID={`calendar-week-day-${day.date}`}>
                <View style={styles.weekDateCol}>
                  <ThemedText variant="micro" color={isToday ? 'accentPrimary' : 'textTertiary'}>
                    {weekday}
                  </ThemedText>
                  <ThemedText
                    variant="headline"
                    color={isToday ? 'accentPrimary' : 'textPrimary'}
                    style={styles.weekDateNum}>
                    {dayNum}
                  </ThemedText>
                </View>
                <View style={styles.weekBarCol}>
                  <View style={styles.weekBar} accessible={false}>
                    {totalBar === 0 ? (
                      <View style={[styles.weekSegment, { flex: 1, backgroundColor: theme.colors.progressTrack }]} />
                    ) : (
                      <>
                        {summary.busy > 0 ? (
                          <View style={[styles.weekSegment, { flex: summary.busy, backgroundColor: theme.colors.textTertiary }]} />
                        ) : null}
                        {trackSegments.map(([key, segment]) => (
                          <View
                            key={key}
                            style={[
                              styles.weekSegment,
                              {
                                flex: segment.minutes,
                                backgroundColor: segment.color
                                  ? trackColors(theme.colors, segment.color).fill
                                  : theme.colors.accentPrimary,
                              },
                            ]}
                          />
                        ))}
                        {summary.free > 0 ? (
                          <View style={[styles.weekSegment, { flex: summary.free, backgroundColor: theme.colors.progressTrack }]} />
                        ) : null}
                      </>
                    )}
                  </View>
                  <View style={styles.weekMetaRow}>
                    <ThemedText variant="caption" color="textSecondary" style={styles.weekStatus}>{statusLine}</ThemedText>
                    {summary.free > 0 && day.date >= today ? (
                      <ThemedText variant="caption" color="statusSuccess" numberOfLines={1} style={[styles.semibold, styles.weekFree]}>
                        {copy.freeInline(formatMinutes(summary.free))}
                      </ThemedText>
                    ) : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
              </Pressable>
            </Fragment>
          );
        })}
        <View style={[styles.weekLegend, { borderTopColor: theme.colors.separator }]}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: theme.colors.textTertiary }]} />
            <ThemedText variant="caption" color="textSecondary">{copy.legendBusy}</ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: theme.colors.trackTealFill }]} />
            <ThemedText variant="caption" color="textSecondary">{copy.legendPlanned}</ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: theme.colors.progressTrack }]} />
            <ThemedText variant="caption" color="textSecondary">{copy.legendFree}</ThemedText>
          </View>
        </View>
      </View>
    </View>
  );
}

export function PlanningView() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const localToday = usePlanningToday();
  const today = localToday.data ?? localDateToday();
  const to = addDays(today, 6);
  const calendar = usePlanningCalendar(today, to);
  const [selected, setSelected] = useState<string | null>(null);
  const [calendarMode, setCalendarMode] = useState<CalendarViewMode>('DAY');
  const [proposals, setProposals] = useState<PlanProposalDto[]>([]);
  const buildPlan = useBuildPlan();

  if (localToday.isPending || calendar.isPending) return <LoadingSkeleton />;
  if (localToday.isError) return <ErrorView message={localToday.error instanceof Error ? errorMessage(localToday.error) : copy.planningFailed} onRetry={() => void localToday.refetch()} />;
  if (calendar.isError) return <ErrorView message={calendar.error instanceof Error ? errorMessage(calendar.error) : copy.planningFailed} onRetry={() => void calendar.refetch()} />;
  const data = calendar.data;
  if (!data || !Array.isArray(data.days)) return null;
  const day = data.days.find((item) => item.date === (selected ?? today)) ?? data.days[0];
  if (!day) return null;
  const dayPlanning = calendarMode === 'DAY';
  const needsAvailability = !data.hasAvailability;

  const summary = dayPlanning
    ? daySummary(day, data.timezone)
    : data.days.reduce(
        (acc, item) => {
          const next = daySummary(item, data.timezone);
          return { free: acc.free + next.free, busy: acc.busy + next.busy, planned: acc.planned + next.planned };
        },
        { free: 0, busy: 0, planned: 0 },
      );

  const unscheduledItems = [
    ...data.unscheduledHabits.map((habit) => {
      // A duration never splits from its unit at the end of a line.
      const amount = habitAmountLabel(habit)?.replace(/ /g, '\u00a0');
      return {
        key: `habit-${habit.id}`,
        title: amount ? `${habit.title} · ${amount}` : habit.title,
        goalId: habit.goalId,
        onSchedule: () =>
          router.push({ pathname: '/planner/schedule', params: { habitId: habit.id, date: day.date } } as unknown as Href),
      };
    }),
    ...data.unscheduledTasks.map((task) => ({
      key: `task-${task.id}`,
      title: task.estimatedMinutes != null ? `${task.title} · ${formatMinutes(task.estimatedMinutes).replace(/ /g, '\u00a0')}` : task.title,
      goalId: task.goalId,
      onSchedule: () =>
        router.push({ pathname: '/planner/schedule', params: { taskId: task.id, date: day.date } } as unknown as Href),
    })),
  ];

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <ThemedText variant="title">{copy.calendarTitle}</ThemedText>
          <ThemedText variant="small" color="textSecondary" numberOfLines={1}>
            {dayPlanning ? formatLocalDate(day.date, { weekday: 'long' }) : formatDateRange(data.from, data.to)}
          </ThemedText>
        </View>
        <SegmentedControl
          value={calendarMode}
          onChange={setCalendarMode}
          options={[{ value: 'DAY', label: copy.dayView }, { value: 'WEEK', label: copy.weekView }]}
          style={styles.modeControl}
          testID="calendar-view-mode"
        />
      </View>

      {dayPlanning ? (
        <DayStrip days={data.days} selected={day.date} today={today} onSelect={setSelected} />
      ) : null}

      <DaySummaryStrip free={summary.free} busy={summary.busy} planned={summary.planned} />

      {needsAvailability && data.unscheduledHabits.length > 0 ? (
        <View
          style={[
            styles.card,
            cardSurface(theme),
          ]}
          testID="planning-needs-availability">
          <ThemedText variant="headline">{copy.availabilityFirst}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{copy.availabilityFirstHint}</ThemedText>
          <View style={styles.inlineActions}>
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

      {dayPlanning ? (
        <VerticalDayTimeline
          day={day}
          now={data.now}
          timezone={data.timezone}
          tracks={data.tracks}
          onPlaceAt={(time) =>
            router.push({ pathname: '/planner/place', params: { date: day.date, time } } as unknown as Href)
          }
        />
      ) : (
        <WeekOverview
          days={data.days}
          today={today}
          timezone={data.timezone}
          tracks={data.tracks}
          onSelect={(date) => {
            setSelected(date);
            setCalendarMode('DAY');
          }}
        />
      )}

      <View style={styles.section}>
        <SectionHeader
          title={copy.needsTime}
          meta={unscheduledItems.length > 0 ? String(unscheduledItems.length) : undefined}
        />
        {unscheduledItems.length > 0 ? (
          <View
            style={[
              styles.card,
              cardSurface(theme),
            ]}>
            {unscheduledItems.map((item, index) => (
              <Fragment key={item.key}>
                {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                <View style={styles.unscheduledRow}>
                  <View style={styles.itemCopy}>
                    <ThemedText variant="body">{item.title}</ThemedText>
                    <TaskTrackTag goalId={item.goalId} tracks={data.tracks} />
                  </View>
                  <Button title={copy.schedule} size="sm" variant="quiet" onPress={item.onSchedule} />
                </View>
              </Fragment>
            ))}
          </View>
        ) : (
          <ThemedText variant="small" color="textSecondary">{copy.allScheduled}</ThemedText>
        )}
      </View>

      {proposals.length > 0 ? (
        <View style={styles.section}>
          <PlanProposalCard
            key={proposals.map((proposal) => proposal.id).join()}
            proposals={proposals}
            onClose={() => setProposals([])}
          />
        </View>
      ) : null}

      {buildPlan.isError ? (
        <ThemedText variant="small" color="statusError">
          {buildPlan.error instanceof Error ? errorMessage(buildPlan.error) : copy.couldNotPlace}
        </ThemedText>
      ) : null}

      <View style={styles.bottomActions}>
        {needsAvailability ? null : (
          <Button
            title={dayPlanning ? copy.planMyDay : copy.buildMyWeek}
            size="lg"
            // One large yellow button per screen: an open proposal's "Apply" takes over.
            variant={proposals.length > 0 ? 'secondary' : 'primary'}
            loading={buildPlan.isPending}
            disabled={data.unscheduledHabits.length === 0}
            onPress={() => buildPlan.mutate({
              habitIds: data.unscheduledHabits.map((habit) => habit.id),
              date: day.date,
              horizonDays: dayPlanning ? 1 : 7,
            }, { onSuccess: setProposals })}
            style={styles.bottomBtn}
            testID={dayPlanning ? 'plan-my-day' : 'build-my-week'}
          />
        )}
        <Button
          title={copy.busyTimeAction}
          variant="secondary"
          size="lg"
          onPress={() => router.push({ pathname: '/planner/commitment', params: { date: day.date } } as unknown as Href)}
          style={styles.bottomBtn}
          testID="calendar-add-busy"
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.setAvailability}
        onPress={() => router.push('/schedule')}
        style={({ pressed }) => [
          styles.linkCard,
          cardSurface(theme),
          tactileStyle({ pressed, edgeColor: theme.colors.separator, depth: theme.edge.card, reducedMotion }),
        ]}
        testID="calendar-week-schedule">
        <ThemedText variant="body">{copy.setAvailability}</ThemedText>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 20 },
  section: { gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0, gap: 2 },
  modeControl: { width: 148, flexShrink: 0 },
  dayStrip: { flexDirection: 'row', gap: 4 },
  dayStripItem: { flex: 1, alignItems: 'center', gap: 4 },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  summaryCard: { flexDirection: 'row', overflow: 'hidden' },
  summaryCell: { flex: 1, paddingVertical: 10, paddingHorizontal: 8, gap: 2 },
  summaryCellCompact: { paddingHorizontal: 6 },
  summaryValueCompact: { fontSize: 13 },
  summaryDivider: { borderLeftWidth: StyleSheet.hairlineWidth },
  tabular: { fontVariant: ['tabular-nums'] },
  card: { paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  divider: { height: StyleSheet.hairlineWidth },
  inlineActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayAxis: { position: 'relative', overflow: 'hidden' },
  hourLine: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 8, pointerEvents: 'none' },
  hourLabel: { width: 48, marginTop: -DAY_AXIS.labelOffset, fontVariant: ['tabular-nums'] },
  hourRule: { flex: 1, height: StyleSheet.hairlineWidth },
  calendarBlock: { position: 'absolute', left: 56, right: 0, paddingHorizontal: 10, justifyContent: 'center', overflow: 'hidden' },
  freeBlock: { borderWidth: 1, borderStyle: 'dashed' },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  blockMark: { fontWeight: '700' },
  blockTitle: { flex: 1, fontWeight: '600' },
  blockEdge: { flexShrink: 0 },
  blockTrack: { flexShrink: 0, maxWidth: '45%', fontWeight: '600' },
  semibold: { fontWeight: '600' },
  nowLine: { position: 'absolute', left: 0, right: 0, height: NOW_LINE_HEIGHT, flexDirection: 'row', alignItems: 'center', zIndex: 2, pointerEvents: 'none' },
  nowPill: { width: 48, paddingHorizontal: 4, height: 18, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  nowPillText: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  nowRule: { height: 2, flex: 1, marginLeft: 8 },
  axisEmpty: { position: 'absolute', left: 56, top: DAY_AXIS.inset + 20, pointerEvents: 'none' },
  placeLayer: { position: 'absolute', left: 56, right: 0, top: 0, bottom: 0 },
  passThrough: { pointerEvents: 'none' },
  weekCard: { paddingTop: 4, paddingBottom: 14, gap: 0 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  weekDateCol: { width: 36, alignItems: 'center' },
  weekDateNum: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  weekBarCol: { flex: 1, gap: 6 },
  weekBar: { flexDirection: 'row', gap: 2, height: 8, borderRadius: 4, overflow: 'hidden' },
  weekSegment: { height: 8 },
  weekMetaRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 8 },
  weekStatus: { flexShrink: 1 },
  weekFree: { flexShrink: 0 },
  weekLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  unscheduledRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  itemCopy: { flex: 1, minWidth: 0, gap: 4, alignItems: 'flex-start' },
  bottomActions: { flexDirection: 'row', gap: 8 },
  bottomBtn: { flex: 1 },
  linkCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 16 },
});
