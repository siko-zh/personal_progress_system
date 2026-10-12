import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, localRepositories } from '@/local-data/access';
import { LocalPlanningEntityNotFoundError } from '@/local-data/planning';
import { newestFirst } from '@/local-data/ordering';
import type { LocalSkipReason } from '@/local-data/tracking';
import { validSkipReasons } from '@/local-data/tracking-state';
import { enumLabel } from '@/lib/i18n';
import { hapticCommit } from '@/lib/haptics';
import type { AreaDto, GoalDto, GoalTaskDto, SkipReasonOption } from './types';
import { goalSchema, type GoalForm } from './validation';

export function useUpdateGoal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id: string; values: GoalForm }) => {
      const validated = goalSchema.parse(values);
      const { planning } = await localRepositories();
      return planning.updateGoal(id, { title: validated.title, description: validated.description || null });
    },
    onSuccess: () => invalidateLocalQueries(client),
  });
}

export type CreateGoalPayload = {
  title: string;
  description?: string;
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
    mutationFn: async (payload: CreateGoalPayload): Promise<GoalDto> => {
      const { planning } = await localRepositories();
      return planning.createGoal({
        title: payload.title,
        description: payload.description?.trim() || null,
      });
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useAreas(goalId: string | null) {
  return useQuery({
    queryKey: ['areas', goalId],
    queryFn: async (): Promise<AreaDto[]> => {
      const { planning } = await localRepositories();
      return planning.listAreas(goalId!);
    },
    enabled: goalId !== null,
  });
}

export function useAreaTasks(areaId: string | null) {
  return useQuery({
    queryKey: ['tasks', 'byArea', areaId],
    queryFn: async (): Promise<GoalTaskDto[]> => {
      const { planning } = await localRepositories();
      return newestFirst(await planning.listTasks({ areaId }));
    },
    enabled: areaId !== null,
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
      skipReason: LocalSkipReason;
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
