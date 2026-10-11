import type { LocalGoal } from '../planning';
import { localDateOf } from '../time';
import { countsAsCompletedSession, type ActivitySources } from './activity';

/** Where effort went: one bucket per area, or per goal for direct goal habits. */
export type TimeAllocation = {
  areaId: string | null;
  areaTitle: string | null;
  goalId: string | null;
  goalTitle: string | null;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
};

type Bucket = { areaId: string | null; goalId: string | null; workMinutes: number; sessions: number; tasksCompleted: number };

/**
 * Allocates completed sessions and tasks of [from, to] (local dates). A task
 * session counts toward the task's area; a habit session toward the habit's
 * area or, without one, its direct goal. Unlinked effort stays in a null bucket.
 */
export function allocateTime(
  sources: ActivitySources,
  goals: readonly LocalGoal[],
  timezone: string,
  from: string,
  to: string,
): TimeAllocation[] {
  const tasksById = new Map(sources.tasks.map((task) => [task.id, task]));
  const habitsById = new Map(sources.habits.map((habit) => [habit.id, habit]));
  const areasById = new Map(sources.areas.map((area) => [area.id, area]));
  const goalTitles = new Map(goals.map((goal) => [goal.id, goal.title]));
  const buckets = new Map<string, Bucket>();
  const bucketFor = (areaId: string | null, goalId: string | null) => {
    const key = `${areaId ?? '-'}|${goalId ?? '-'}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { areaId, goalId, workMinutes: 0, sessions: 0, tasksCompleted: 0 };
      buckets.set(key, bucket);
    }
    return bucket;
  };
  const inRange = (date: string) => date >= from && date <= to;

  for (const session of sources.sessions) {
    if (!countsAsCompletedSession(session)) continue;
    if (!inRange(localDateOf(session.startedAt, timezone))) continue;
    let areaId = session.taskId ? (tasksById.get(session.taskId)?.areaId ?? null) : null;
    let directGoalId: string | null = null;
    if (areaId === null && session.habitId) {
      const habit = habitsById.get(session.habitId);
      if (habit) {
        areaId = habit.areaId;
        directGoalId = areaId === null ? habit.goalId : null;
      }
    }
    const bucket = bucketFor(areaId, directGoalId);
    bucket.workMinutes += session.durationMinutes ?? 0;
    bucket.sessions += 1;
  }

  for (const task of sources.tasks) {
    if (task.status !== 'COMPLETED' || !task.completedAt) continue;
    if (!inRange(localDateOf(task.completedAt, timezone))) continue;
    bucketFor(task.areaId, null).tasksCompleted += 1;
  }

  return [...buckets.values()]
    .map((bucket) => {
      const area = bucket.areaId ? areasById.get(bucket.areaId) : undefined;
      const goalId = area ? area.goalId : bucket.goalId;
      return {
        areaId: bucket.areaId,
        areaTitle: area?.title ?? null,
        goalId,
        goalTitle: goalId ? (goalTitles.get(goalId) ?? null) : null,
        workMinutes: bucket.workMinutes,
        sessions: bucket.sessions,
        tasksCompleted: bucket.tasksCompleted,
      };
    })
    .sort((left, right) => right.workMinutes - left.workMinutes);
}
