import type { LocalGoal } from '../planning';
import { localDateOf } from '../time';
import {
  countsAsCompletedSession,
  sessionGoalId,
  taskGoalId,
  type ActivitySources,
} from './activity';

/** Where effort went: one bucket per area, or per goal for direct goal work. */
export type TimeAllocation = {
  areaId: string | null;
  areaTitle: string | null;
  goalId: string | null;
  goalTitle: string | null;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
  /** Sessions that recorded a result note. */
  results: number;
};

type Bucket = {
  areaId: string | null;
  goalId: string | null;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
  results: number;
};

/**
 * Allocates completed sessions and tasks of [from, to] (local dates) using the
 * same track attribution precedence as Momentum (`sessionGoalId` / `taskGoalId`).
 * Legacy area metadata is preserved when it matches the resolved track.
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
  const areaGoals = new Map(sources.areas.map((area) => [area.id, area.goalId]));
  const goalTitles = new Map(goals.map((goal) => [goal.id, goal.title]));
  const buckets = new Map<string, Bucket>();
  const bucketFor = (areaId: string | null, goalId: string | null) => {
    const key = `${areaId ?? '-'}|${goalId ?? '-'}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { areaId, goalId, workMinutes: 0, sessions: 0, tasksCompleted: 0, results: 0 };
      buckets.set(key, bucket);
    }
    return bucket;
  };
  const matchingAreaId = (candidateAreaId: string | null, goalId: string | null): string | null => {
    if (!candidateAreaId || !goalId) return null;
    return areaGoals.get(candidateAreaId) === goalId ? candidateAreaId : null;
  };
  const inRange = (date: string) => date >= from && date <= to;

  for (const session of sources.sessions) {
    if (!countsAsCompletedSession(session)) continue;
    if (!inRange(localDateOf(session.startedAt, timezone))) continue;
    const goalId = sessionGoalId(session, tasksById, habitsById, areaGoals);
    const task = session.taskId ? tasksById.get(session.taskId) : undefined;
    const habit = session.habitId ? habitsById.get(session.habitId) : undefined;
    const areaId =
      matchingAreaId(task?.areaId ?? null, goalId) ??
      matchingAreaId(habit?.areaId ?? null, goalId);
    const bucket = bucketFor(areaId, areaId === null ? goalId : null);
    bucket.workMinutes += session.durationMinutes ?? 0;
    bucket.sessions += 1;
    if (session.resultNote?.trim()) bucket.results += 1;
  }

  for (const task of sources.tasks) {
    if (task.status !== 'COMPLETED' || !task.completedAt) continue;
    if (!inRange(localDateOf(task.completedAt, timezone))) continue;
    const goalId = taskGoalId(task, areaGoals);
    const areaId = matchingAreaId(task.areaId, goalId);
    bucketFor(areaId, areaId === null ? goalId : null).tasksCompleted += 1;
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
        results: bucket.results,
      };
    })
    .sort((left, right) => right.workMinutes - left.workMinutes);
}
