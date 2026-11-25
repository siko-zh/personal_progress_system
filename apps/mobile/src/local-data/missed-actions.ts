import type { LocalTask } from './planning';
import {
  canPlace,
  earliestSlot,
  taskScheduledEnd,
  type PlanningConstraints,
} from './planning-engine';
import { addDays, localDateOf, localTimeOf, minutesOfDay } from './time';
import type { LocalHabitEntry, LocalWorkSession } from './tracking';

/**
 * Missed actions (CAL004): a planned action whose time has passed with no work
 * recorded on it. The user picks what happens next; nothing is moved on its
 * own (spec §53.2 defers autonomous rescheduling) and missed work is never
 * compensated automatically (spec §7.3).
 */
export const MISSED_ACTION_RULES = Object.freeze({
  /** Today and the six days before it; older plans are left alone. */
  lookbackDays: 7,
  /** "Later today" starts on the next five-minute mark from now. */
  stepMinutes: 5,
});

export type SlotOption = { date: string; startTime: string; endTime: string };

export type MissedAction = {
  task: LocalTask;
  /** When the action was planned, in the workspace's local date and time. */
  planned: SlotOption;
  /** The first free slot left today, or null when nothing fits. */
  laterToday: SlotOption | null;
  /** Tomorrow at the same time when it is free, else tomorrow's first free slot. */
  tomorrow: SlotOption | null;
  /** The action's smaller version, when it has one. */
  minimumMinutes: number | null;
};

export type MissedActionSources = {
  tasks: readonly LocalTask[];
  sessions: readonly LocalWorkSession[];
  entries: readonly LocalHabitEntry[];
  constraints: PlanningConstraints;
  /** Current instant (ISO). */
  now: string;
};

function plannedMinutes(task: LocalTask): number {
  return Math.round((Date.parse(taskScheduledEnd(task)) - Date.parse(task.scheduledStart!)) / 60_000);
}

/**
 * Whether a scheduled task or habit block has completed work (a completed
 * task, a completed session on the task, or a DONE/MINIMUM habit entry or
 * completed habit session on the scheduled day).
 */
export function isScheduledTaskDone(
  task: LocalTask,
  scheduledDate: string,
  sources: Pick<MissedActionSources, 'sessions' | 'entries'>,
  timezone: string,
): boolean {
  if (task.status === 'COMPLETED') return true;
  if (sources.sessions.some((session) => session.taskId === task.id && session.status === 'COMPLETED')) {
    return true;
  }
  if (!task.habitId) return false;
  return (
    sources.entries.some(
      (entry) =>
        entry.habitId === task.habitId &&
        entry.localDate === scheduledDate &&
        (entry.status === 'DONE' || entry.status === 'MINIMUM'),
    ) ||
    sources.sessions.some(
      (session) =>
        session.habitId === task.habitId &&
        session.status === 'COMPLETED' &&
        localDateOf(session.startedAt, timezone) === scheduledDate,
    )
  );
}

/** Whether a scheduled task or habit block was explicitly skipped. */
export function isScheduledTaskSkipped(
  task: LocalTask,
  scheduledDate: string,
  sources: Pick<MissedActionSources, 'entries'>,
): boolean {
  if (task.status === 'SKIPPED') return true;
  if (!task.habitId || task.status === 'COMPLETED') return false;
  return sources.entries.some(
    (entry) =>
      entry.habitId === task.habitId &&
      entry.localDate === scheduledDate &&
      entry.status === 'SKIPPED',
  );
}

/**
 * Work recorded on the action decides, not the clock: a session on the task, or
 * for a habit's planned slot any entry or session of that habit on the planned day.
 */
function hasRecordedWork(
  task: LocalTask,
  scheduledDate: string,
  sources: Pick<MissedActionSources, 'sessions' | 'entries'>,
  timezone: string,
): boolean {
  const counts = (session: LocalWorkSession) => session.status !== 'ABANDONED';
  if (sources.sessions.some((session) => session.taskId === task.id && counts(session))) return true;
  if (!task.habitId) return false;
  return (
    sources.entries.some((entry) => entry.habitId === task.habitId && entry.localDate === scheduledDate) ||
    sources.sessions.some(
      (session) =>
        session.habitId === task.habitId &&
        counts(session) &&
        localDateOf(session.startedAt, timezone) === scheduledDate,
    )
  );
}

function tomorrowOption(task: LocalTask, today: string, constraints: PlanningConstraints): SlotOption | null {
  const date = addDays(today, 1);
  const { timezone } = constraints;
  const end = taskScheduledEnd(task);
  const startTime = localTimeOf(task.scheduledStart!, timezone);
  const endTime = localTimeOf(end, timezone);
  const sameDay = localDateOf(task.scheduledStart!, timezone) === localDateOf(end, timezone);
  if (sameDay && canPlace(date, startTime, endTime, constraints, task.id)) {
    return { date, startTime, endTime };
  }
  const slot = earliestSlot(date, plannedMinutes(task), constraints, task.id);
  return slot ? { date, ...slot } : null;
}

/** Missed actions of the last week, the most recently planned first. */
export function missedActions(sources: MissedActionSources): MissedAction[] {
  const { constraints, now } = sources;
  const { timezone } = constraints;
  const today = localDateOf(now, timezone);
  const earliestDate = addDays(today, -(MISSED_ACTION_RULES.lookbackDays - 1));
  const step = MISSED_ACTION_RULES.stepMinutes;
  const nextStart = Math.ceil(minutesOfDay(localTimeOf(now, timezone)) / step) * step;

  return sources.tasks
    .filter((task) => task.status === 'TODO' && task.scheduledStart !== null)
    .filter((task) => Date.parse(taskScheduledEnd(task)) <= Date.parse(now))
    .map((task) => ({ task, scheduledDate: localDateOf(task.scheduledStart!, timezone) }))
    .filter(({ scheduledDate }) => scheduledDate >= earliestDate)
    .filter(({ task, scheduledDate }) => !hasRecordedWork(task, scheduledDate, sources, timezone))
    .sort((left, right) => right.task.scheduledStart!.localeCompare(left.task.scheduledStart!))
    .map(({ task, scheduledDate }) => {
      const later = earliestSlot(today, plannedMinutes(task), constraints, task.id, nextStart);
      return {
        task,
        planned: {
          date: scheduledDate,
          startTime: localTimeOf(task.scheduledStart!, timezone),
          endTime: localTimeOf(taskScheduledEnd(task), timezone),
        },
        laterToday: later ? { date: today, ...later } : null,
        tomorrow: tomorrowOption(task, today, constraints),
        minimumMinutes: task.minimumMinutes !== null && task.minimumMinutes > 0 ? task.minimumMinutes : null,
      };
    });
}
