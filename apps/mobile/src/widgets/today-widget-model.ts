import { habitProgressLabel } from '@/features/today/habit-progress';
import type { DashboardTodayDto, TaskDto } from '@/features/today/types';
import { formatLocalDate } from '@/lib/date';
import { t } from '@/lib/i18n';
import { localTimeOf } from '@/local-data/time';

export type TodayWidgetStatus = 'open' | 'missed' | 'done' | 'minimum' | 'skipped';

export type TodayWidgetItem = {
  key: string;
  title: string;
  status: TodayWidgetStatus;
  /** Time, progress or "Missed"; null when there is nothing to add. */
  detail: string | null;
};

/** What the "Today" home-screen widget shows (WID001); plain data, no widget primitives. */
export type TodayWidgetModel = {
  title: string;
  momentumLabel: string;
  doneLabel: string;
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

/**
 * Today's actions in the order they matter: missed first, then what is still
 * open (planned by time, then habits, then anytime work), then what is settled.
 */
export function todayWidgetModel(
  dashboard: DashboardTodayDto,
  timezone: string,
  rows: number = TODAY_WIDGET_ROWS,
): TodayWidgetModel {
  const missedIds = new Set(dashboard.missedTasks.map((item) => item.task.id));
  const openTasks = dashboard.todayTasks.filter((task) => task.status !== 'COMPLETED' && !missedIds.has(task.id));
  const planned = openTasks
    .filter((task) => task.scheduledStart !== null)
    .sort((left, right) => left.scheduledStart!.localeCompare(right.scheduledStart!));
  const anytime = openTasks.filter((task) => task.scheduledStart === null);
  const openHabits = dashboard.todayHabits.filter((habit) => habit.entryStatus === null);
  const settledHabits = dashboard.todayHabits.filter((habit) => habit.entryStatus !== null);
  const completed = dashboard.todayTasks.filter((task) => task.status === 'COMPLETED');

  const items: TodayWidgetItem[] = [
    ...dashboard.missedTasks.map(({ task }) => ({
      key: `task-${task.id}`, title: task.title, status: 'missed' as const, detail: t('Missed'),
    })),
    ...planned.map((task) => ({
      key: `task-${task.id}`, title: task.title, status: 'open' as const, detail: taskTime(task, timezone),
    })),
    ...openHabits.map((habit) => ({
      key: `habit-${habit.id}`, title: habit.title, status: 'open' as const, detail: habitProgressLabel(habit),
    })),
    ...anytime.map((task) => ({ key: `task-${task.id}`, title: task.title, status: 'open' as const, detail: null })),
    ...settledHabits.map((habit) => ({
      key: `habit-${habit.id}`,
      title: habit.title,
      status: habit.entryStatus === 'DONE' ? ('done' as const) : habit.entryStatus === 'MINIMUM' ? ('minimum' as const) : ('skipped' as const),
      detail: habitProgressLabel(habit),
    })),
    ...completed.map((task) => ({ key: `task-${task.id}`, title: task.title, status: 'done' as const, detail: null })),
  ];
  const done =
    completed.length + settledHabits.filter((habit) => habit.entryStatus !== 'SKIPPED').length;
  const total = dashboard.todayTasks.length + dashboard.todayHabits.length;

  return {
    title: `${t('Today')} · ${formatLocalDate(dashboard.date, { weekday: 'short', month: 'short' })}`,
    momentumLabel: `${t('Momentum')} ${dashboard.momentum.score}`,
    doneLabel: t('{{0}} of {{1}} done', done, total),
    items: items.slice(0, rows),
    more: Math.max(0, items.length - rows),
    empty: items.length === 0 ? t('Nothing planned for today yet.') : null,
  };
}
