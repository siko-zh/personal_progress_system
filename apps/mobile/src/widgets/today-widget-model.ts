import { habitProgressLabel } from '@/features/today/habit-progress';
import type { DashboardTodayDto, TaskDto } from '@/features/today/types';
import { formatLocalDate } from '@/lib/date';
import { countOf, t } from '@/lib/i18n';
import {
  selectAtRiskTrackStreaks,
  type TrackStreak,
} from '@/local-data/progress/track-streak';
import { localTimeOf } from '@/local-data/time';
import type { TrackColorKey } from '@/local-data/track-colors';

export type TodayWidgetStatus = 'open' | 'missed' | 'done' | 'minimum' | 'skipped';

export type TodayWidgetItem = {
  key: string;
  title: string;
  status: TodayWidgetStatus;
  /** Time, progress or "Missed"; null when there is nothing to add. */
  detail: string | null;
  /** Track color dot when the action belongs to a track. */
  trackColor?: TrackColorKey;
};

/** What the "Today" home-screen widget shows (WID001 + PP2); plain data, no widget primitives. */
export type TodayWidgetModel = {
  title: string;
  momentumLabel: string;
  doneLabel: string;
  /** Compact «N of M» for the header; empty before onboarding. */
  countLabel: string;
  /** The bar counts the same actions as `countLabel`. */
  dayDone: number;
  dayTotal: number;
  dayComplete: boolean;
  /** Running or paused focus session label when one is active. */
  activeSessionLabel: string | null;
  /** One quiet streak-at-risk reminder line (spec §5.4.1 п. 8, never red). */
  streakHint: string | null;
  items: TodayWidgetItem[];
  /** How many more items did not fit. */
  more: number;
  /** Shown instead of the list when nothing is planned. */
  empty: string | null;
};

/** Rows that fit a 4×2 widget under its header. */
export const TODAY_WIDGET_ROWS = 4;

function taskTime(task: TaskDto, timezone: string): string | null {
  return task.scheduledStart ? localTimeOf(task.scheduledStart, timezone) : null;
}

function buildStreakRiskLine(
  dashboard: DashboardTodayDto,
  streaks?: Record<string, TrackStreak> | ReadonlyMap<string, TrackStreak>,
): string | null {
  const atRisk = selectAtRiskTrackStreaks(dashboard.activeGoals, streaks);
  if (atRisk.length === 0) return null;
  const first = atRisk[0];
  // A long track name must not push the point of the reminder out of the widget.
  const letters = Array.from(first.title);
  const name = letters.length > 20 ? `${letters.slice(0, 19).join('').trimEnd()}…` : first.title;
  if (atRisk.length > 1) {
    return `${name} ${t('and {{0}} more: weekly norm at risk', countOf(atRisk.length - 1, 'track'))}`;
  }
  const { daysLeft, remainingNeeded, canSaveWithWork } = first.currentWeek;
  const hasFreeze = first.streak.freezesHeld > 0;
  const isLastDay = daysLeft <= 1;
  let body: string;
  if (hasFreeze && !canSaveWithWork) {
    body = t('a freeze will keep the streak this week');
  } else if (isLastDay && hasFreeze) {
    body = t('today is the last chance this week · a freeze will keep the streak');
  } else if (isLastDay) {
    body = t('today is the last chance this week');
  } else if (hasFreeze) {
    body = t(
      '{{0}} left, {{1}} more needed · a freeze will keep the streak',
      countOf(daysLeft, 'day'),
      countOf(remainingNeeded, 'time'),
    );
  } else {
    body = t(
      '{{0}} left, {{1}} more needed',
      countOf(daysLeft, 'day'),
      countOf(remainingNeeded, 'time'),
    );
  }
  return `${name}: ${body}`;
}

function buildActiveSessionLabel(dashboard: DashboardTodayDto): string | null {
  const session = dashboard.activeSession;
  if (!session) return null;
  const name = session.title ?? session.habitTitle ?? session.taskTitle;
  const prefix = session.pausedAt ? t('Paused') : t('In progress');
  return name ? `${prefix} · ${name}` : prefix;
}

function withTrackColor(
  item: Omit<TodayWidgetItem, 'trackColor'>,
  trackColor: TrackColorKey | null | undefined,
): TodayWidgetItem {
  return trackColor ? { ...item, trackColor } : item;
}

/**
 * Today's actions in the order they matter: missed first, then what is still
 * open (planned by time, then habits, then anytime work), then what is settled.
 */
export function todayWidgetModel(
  dashboard: DashboardTodayDto,
  timezone: string,
  rows: number = TODAY_WIDGET_ROWS,
  streaks?: Record<string, TrackStreak> | ReadonlyMap<string, TrackStreak>,
  hintRows: number = 1,
): TodayWidgetModel {
  const missedIds = new Set(dashboard.missedTasks.map((item) => item.task.id));
  const habitById = new Map(dashboard.todayHabits.map((habit) => [habit.id, habit]));
  const taskTrackColor = (task: TaskDto): TrackColorKey | null =>
    task.goalId ? (dashboard.tracks[task.goalId]?.color ?? null) : null;
  const activeTasks = dashboard.todayTasks.filter((task) => task.status !== 'SKIPPED');
  const effectiveTaskStatus = (task: TaskDto): 'open' | 'done' | 'minimum' | 'skipped' => {
    if (task.status === 'COMPLETED') return 'done';
    const habit = task.habitId ? habitById.get(task.habitId) : undefined;
    if (habit?.entryStatus === 'DONE') return 'done';
    if (habit?.entryStatus === 'MINIMUM') return 'minimum';
    if (habit?.entryStatus === 'SKIPPED') return 'skipped';
    return 'open';
  };
  const scheduledHabitIds = new Set([
    ...activeTasks
      .filter((task) => task.habitId !== null && task.scheduledStart !== null)
      .map((task) => task.habitId!),
    ...dashboard.missedTasks
      .filter((item) => item.planned.date === dashboard.date && item.task.habitId !== null)
      .map((item) => item.task.habitId!),
  ]);
  const openTasks = activeTasks.filter(
    (task) => effectiveTaskStatus(task) === 'open' && !missedIds.has(task.id),
  );
  const planned = openTasks
    .filter((task) => task.scheduledStart !== null)
    .sort((left, right) => left.scheduledStart!.localeCompare(right.scheduledStart!));
  const anytime = openTasks.filter((task) => task.scheduledStart === null);
  const unscheduledHabits = dashboard.todayHabits.filter((habit) => !scheduledHabitIds.has(habit.id));
  const openHabits = unscheduledHabits.filter((habit) => habit.entryStatus === null);
  const settledHabits = unscheduledHabits.filter((habit) => habit.entryStatus !== null);
  const settledTasks = activeTasks.filter(
    (task) => !missedIds.has(task.id) && effectiveTaskStatus(task) !== 'open',
  );

  const items: TodayWidgetItem[] = [
    ...dashboard.missedTasks.map(({ task }) =>
      withTrackColor(
        {
          key: `task-${task.id}`,
          title: task.title,
          status: 'missed' as const,
          detail: t('Missed'),
        },
        taskTrackColor(task),
      ),
    ),
    ...planned.map((task) =>
      withTrackColor(
        {
          key: `task-${task.id}`,
          title: task.title,
          status: 'open' as const,
          detail: taskTime(task, timezone),
        },
        taskTrackColor(task),
      ),
    ),
    ...openHabits.map((habit) =>
      withTrackColor(
        {
          key: `habit-${habit.id}`,
          title: habit.title,
          status: 'open' as const,
          detail: habitProgressLabel(habit),
        },
        habit.goalColor,
      ),
    ),
    ...anytime.map((task) =>
      withTrackColor(
        {
          key: `task-${task.id}`,
          title: task.title,
          status: 'open' as const,
          detail: null,
        },
        taskTrackColor(task),
      ),
    ),
    ...settledHabits.map((habit) =>
      withTrackColor(
        {
          key: `habit-${habit.id}`,
          title: habit.title,
          status:
            habit.entryStatus === 'DONE'
              ? ('done' as const)
              : habit.entryStatus === 'MINIMUM'
                ? ('minimum' as const)
                : ('skipped' as const),
          detail: habitProgressLabel(habit),
        },
        habit.goalColor,
      ),
    ),
    ...settledTasks.map((task) => {
      const status = effectiveTaskStatus(task);
      return withTrackColor(
        {
          key: `task-${task.id}`,
          title: task.title,
          status: status === 'open' ? ('done' as const) : status,
          detail: null,
        },
        taskTrackColor(task),
      );
    }),
  ];
  const done =
    settledTasks.filter((task) => {
      const status = effectiveTaskStatus(task);
      return status === 'done' || status === 'minimum';
    }).length + settledHabits.filter((habit) => habit.entryStatus !== 'SKIPPED').length;
  const total = activeTasks.length + unscheduledHabits.length;

  const activeSessionLabel = buildActiveSessionLabel(dashboard);
  const streakHint = buildStreakRiskLine(dashboard, streaks);
  // The session and the reminder take rows; the reminder goes first when space is short.
  const sessionRows = activeSessionLabel ? 1 : 0;
  const shownHint = rows - sessionRows > hintRows ? streakHint : null;
  const visibleRows = Math.max(1 - sessionRows, rows - sessionRows - (shownHint ? hintRows : 0));

  return {
    title: `${t('Today')} · ${formatLocalDate(dashboard.date, { weekday: 'short', month: 'short' })}`,
    momentumLabel: `${t('Momentum')} ${dashboard.momentum.score}`,
    doneLabel: t('{{0}} of {{1}} done', done, total),
    countLabel: t('{{0}} of {{1}}', done, total),
    dayDone: done,
    dayTotal: total,
    dayComplete: dashboard.planComplete && done === total,
    activeSessionLabel,
    streakHint: shownHint,
    items: items.slice(0, visibleRows),
    more: Math.max(0, items.length - visibleRows),
    empty: items.length === 0 ? t('Nothing planned for today yet.') : null,
  };
}
