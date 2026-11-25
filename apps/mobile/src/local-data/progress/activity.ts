import type { LocalArea, LocalHabit, LocalTask } from '../planning';
import { localDateOf } from '../time';
import type { LocalHabitEntry, LocalWorkSession } from '../tracking';

/** Aggregated evidence of one local calendar day (momentum-spec §1). */
export type DailyActivity = {
  workMinutes: number;
  completedTasks: number;
  completedHabits: number;
  goals: Set<string>;
};

export type ActivitySources = {
  sessions: readonly LocalWorkSession[];
  tasks: readonly LocalTask[];
  entries: readonly LocalHabitEntry[];
  habits: readonly LocalHabit[];
  areas: readonly LocalArea[];
};

export function emptyActivity(): DailyActivity {
  return { workMinutes: 0, completedTasks: 0, completedHabits: 0, goals: new Set() };
}

/** Active day (D4): work > 0, a DONE/MINIMUM habit entry or a completed task. */
export function isActiveDay(activity: DailyActivity | undefined): boolean {
  return (
    activity !== undefined &&
    (activity.workMinutes > 0 || activity.completedTasks > 0 || activity.completedHabits > 0)
  );
}

export function countsAsCompletedSession(session: LocalWorkSession): boolean {
  return session.status === 'COMPLETED' && session.durationMinutes !== null;
}

export function countsAsHabitProgress(entry: LocalHabitEntry): boolean {
  return entry.status === 'DONE' || entry.status === 'MINIMUM';
}

/** Resolves the goal (track) a task contributes to: direct link first, then legacy area. */
export function taskGoalId(
  task: Pick<LocalTask, 'goalId' | 'areaId'> | undefined,
  areaGoals: ReadonlyMap<string, string>,
): string | null {
  if (!task) return null;
  if (task.goalId) return task.goalId;
  return task.areaId ? (areaGoals.get(task.areaId) ?? null) : null;
}

/** Resolves the goal a habit contributes to: direct goal first, then area goal. */
export function habitGoalId(
  habit: Pick<LocalHabit, 'goalId' | 'areaId'> | undefined,
  areaGoals: ReadonlyMap<string, string>,
): string | null {
  if (!habit) return null;
  if (habit.goalId) return habit.goalId;
  return habit.areaId ? (areaGoals.get(habit.areaId) ?? null) : null;
}

/**
 * Resolves the track (goal) a session contributes to with one shared precedence
 * across Momentum, Progress, and Statistics: explicit session track, then task
 * track, then habit track (direct link before legacy area).
 */
export function sessionGoalId(
  session: Pick<LocalWorkSession, 'goalId' | 'taskId' | 'habitId'>,
  tasksById: ReadonlyMap<string, Pick<LocalTask, 'goalId' | 'areaId'>>,
  habitsById: ReadonlyMap<string, Pick<LocalHabit, 'goalId' | 'areaId'>>,
  areaGoals: ReadonlyMap<string, string>,
): string | null {
  return (
    session.goalId ??
    taskGoalId(session.taskId ? tasksById.get(session.taskId) : undefined, areaGoals) ??
    habitGoalId(session.habitId ? habitsById.get(session.habitId) : undefined, areaGoals)
  );
}

/**
 * Builds per-day activity in the workspace timezone. Sessions are attributed
 * to the day they started; completed tasks to the day they were completed.
 */
export function buildDailyActivity(
  sources: ActivitySources,
  timezone: string,
  from: string,
  to: string,
): Map<string, DailyActivity> {
  const tasksById = new Map(sources.tasks.map((task) => [task.id, task]));
  const habitsById = new Map(sources.habits.map((habit) => [habit.id, habit]));
  const areaGoals = new Map(sources.areas.map((area) => [area.id, area.goalId]));
  const activity = new Map<string, DailyActivity>();
  const dayOf = (date: string) => {
    let daily = activity.get(date);
    if (!daily) {
      daily = emptyActivity();
      activity.set(date, daily);
    }
    return daily;
  };
  const inRange = (date: string) => date >= from && date <= to;

  for (const session of sources.sessions) {
    if (!countsAsCompletedSession(session)) continue;
    const date = localDateOf(session.startedAt, timezone);
    if (!inRange(date)) continue;
    const daily = dayOf(date);
    daily.workMinutes += session.durationMinutes ?? 0;
    const goalId = sessionGoalId(session, tasksById, habitsById, areaGoals);
    if (goalId) daily.goals.add(goalId);
  }

  for (const task of sources.tasks) {
    if (task.status !== 'COMPLETED' || !task.completedAt) continue;
    const date = localDateOf(task.completedAt, timezone);
    if (!inRange(date)) continue;
    const daily = dayOf(date);
    daily.completedTasks += 1;
    const goalId = taskGoalId(task, areaGoals);
    if (goalId) daily.goals.add(goalId);
  }

  for (const entry of sources.entries) {
    if (!countsAsHabitProgress(entry) || !inRange(entry.localDate)) continue;
    const daily = dayOf(entry.localDate);
    daily.completedHabits += 1;
    const goalId = habitGoalId(habitsById.get(entry.habitId), areaGoals);
    if (goalId) daily.goals.add(goalId);
  }

  return activity;
}
