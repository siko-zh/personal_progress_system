import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, localRepositories, withLocalData } from '@/local-data/access';
import { LocalPlanningEntityNotFoundError } from '@/local-data/planning';
import { newestFirst } from '@/local-data/ordering';
import {
  loadTrackStreaks,
  updateTrackStreakNorm,
  type TrackStreak,
} from '@/local-data/progress/track-streak';
import type { LocalSkipReason } from '@/local-data/tracking';
import { validSkipReasons } from '@/local-data/tracking-state';
import type { TrackColorKey } from '@/local-data/track-colors';
import { enumLabel } from '@/lib/i18n';
import { hapticCommit } from '@/lib/haptics';
import type { GoalDto, GoalTaskDto, SkipReasonOption } from './types';
import { goalSchema, type GoalForm } from './validation';

export function useTrackStreaks() {
  return useQuery({
    queryKey: ['track-streaks'],
    queryFn: async (): Promise<Record<string, TrackStreak>> =>
      withLocalData(async (context) => Object.fromEntries(await loadTrackStreaks(context))),
  });
}

export function useUpdateGoal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      values,
      color,
      weeklyNorm,
    }: {
      id: string;
      values: GoalForm;
      color?: TrackColorKey;
      weeklyNorm?: number | null;
    }) => {
      const validated = goalSchema.parse(values);
      return withLocalData(async (context) => {
        const updated = await context.repositories.planning.updateGoal(id, {
          title: validated.title,
          description: validated.description || null,
          color,
        });
        if (weeklyNorm !== undefined) {
          await updateTrackStreakNorm(context, id, weeklyNorm);
        }
        return updated;
      });
    },
    onSuccess: () => invalidateLocalQueries(client),
  });
}

/**
 * Archives a goal together with its active habits. Sessions, entries and
 * revisions stay intact. Habits go first, so a retry after a partial failure
 * simply finishes the job.
 */
export function useArchiveGoal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (goalId: string) => {
      const { planning } = await localRepositories();
      const habits = await planning.listHabits({ goalId, active: true });
      for (const habit of habits) await planning.updateHabit(habit.id, { active: false });
      const tasks = await planning.listTasks({ goalId });
      for (const task of tasks) {
        if (task.status === 'TODO' || task.status === 'IN_PROGRESS') {
          await planning.updateTask(task.id, { status: 'ARCHIVED' });
        }
      }
      return planning.updateGoal(goalId, { status: 'ARCHIVED' });
    },
    onSuccess: () => invalidateLocalQueries(client),
  });
}

/** Habits archived this close before their goal were archived together with it. */
const ARCHIVED_WITH_GOAL_MS = 60_000;

/**
 * Brings an archived goal back with the habits that left together with it.
 * A habit qualifies when its latest revision only switched `active` off, just
 * before the goal's archive time; habits archived earlier on their own stay so.
 */
export function useRestoreGoal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (goalId: string) => {
      const { planning } = await localRepositories();
      const goal = await planning.getGoal(goalId);
      if (!goal) throw new LocalPlanningEntityNotFoundError('Goal', goalId);
      const archivedAt = Date.parse(goal.updatedAt);
      for (const habit of await planning.listHabits({ goalId, active: false })) {
        const revisions = await planning.listHabitRevisions(habit.id);
        const latest = revisions.reduce<(typeof revisions)[number] | null>(
          (newest, revision) => (newest && newest.version > revision.version ? newest : revision),
          null,
        );
        const gap = latest ? archivedAt - Date.parse(latest.createdAt) : Number.NaN;
        const archivedWithGoal =
          latest !== null &&
          latest.changedFields.length === 1 &&
          latest.changedFields[0] === 'active' &&
          gap >= 0 &&
          gap < ARCHIVED_WITH_GOAL_MS;
        if (archivedWithGoal) await planning.updateHabit(habit.id, { active: true });
      }
      return planning.updateGoal(goalId, { status: 'ACTIVE' });
    },
    onSuccess: () => invalidateLocalQueries(client),
  });
}

export type CreateGoalPayload = {
  title: string;
  description?: string;
  color?: TrackColorKey;
  weeklyNorm?: number | null;
};

export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: async (): Promise<GoalDto[]> => {
      const { planning } = await localRepositories();
      return newestFirst(await planning.listGoals());
    },
  });
}

export function useCreateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateGoalPayload): Promise<GoalDto> =>
      withLocalData(async (context) => {
        const created = await context.repositories.planning.createGoal({
          title: payload.title,
          description: payload.description?.trim() || null,
          color: payload.color,
        });
        if (payload.weeklyNorm != null) {
          await updateTrackStreakNorm(context, created.id, payload.weeklyNorm);
        }
        return created;
      }),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** Tasks of one track, including those linked through a legacy area (migration 5). */
export function useGoalTasks(goalId: string | null) {
  return useQuery({
    queryKey: ['tasks', 'byGoal', goalId],
    queryFn: async (): Promise<GoalTaskDto[]> => {
      const { planning } = await localRepositories();
      return newestFirst(await planning.listTasks({ goalId }));
    },
    enabled: goalId !== null,
  });
}

export function useToggleTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      completed,
    }: {
      taskId: string;
      completed: boolean;
    }): Promise<GoalTaskDto> => {
      const { planning } = await localRepositories();
      return planning.updateTask(taskId, { status: completed ? 'COMPLETED' : 'TODO' });
    },
    onSuccess: () => {
      void hapticCommit();
      void invalidateLocalQueries(queryClient);
    },
  });
}

export function useTask(taskId: string | null) {
  return useQuery({
    queryKey: ['tasks', taskId],
    queryFn: async (): Promise<GoalTaskDto> => {
      const { planning } = await localRepositories();
      const task = await planning.getTask(taskId!);
      if (!task) throw new LocalPlanningEntityNotFoundError('Task', taskId!);
      return task;
    },
    enabled: taskId !== null,
  });
}

/** Fixed skip-reason vocabulary (spec §4.13), labelled in the current locale. */
export function useSkipReasons() {
  return useQuery({
    queryKey: ['skip-reasons'],
    queryFn: async (): Promise<SkipReasonOption[]> =>
      validSkipReasons().map((code) => ({ code, label: enumLabel(code) })),
  });
}

export function useSkipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      skipReason,
    }: {
      taskId: string;
      skipReason: LocalSkipReason | null;
    }): Promise<GoalTaskDto> => {
      const { planning } = await localRepositories();
      return planning.updateTask(taskId, { status: 'SKIPPED', skipReason });
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useReopenTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string): Promise<GoalTaskDto> => {
      const { planning } = await localRepositories();
      return planning.updateTask(taskId, { status: 'TODO' });
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}
