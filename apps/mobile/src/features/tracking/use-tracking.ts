import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, localRepositories, withLocalData } from '@/local-data/access';
import { newestFirst } from '@/local-data/ordering';
import { localToday } from '@/local-data/progress/evidence';
import type { HabitDto } from '@/features/habits/types';
import type { GoalTaskDto } from '@/features/goals/types';

export type ManualLogPayload = {
  habitId?: string;
  taskId?: string;
  /** Local day the work belongs to; today when omitted. */
  localDate?: string;
  durationMinutes: number;
  resultNote?: string;
};

export type ManualLogResponse = {
  id: string;
};

/** Today in the person's timezone, so past days can be offered for logging. */
export function useLocalToday() {
  return useQuery({
    queryKey: ['tracking', 'today'],
    queryFn: (): Promise<string> => withLocalData(localToday),
  });
}

export function useAllHabits() {
  return useQuery({
    queryKey: ['habits', 'active'],
    queryFn: async (): Promise<HabitDto[]> => {
      const { planning } = await localRepositories();
      return newestFirst(await planning.listHabits({ active: true }));
    },
  });
}

const LOGGABLE_TASK_STATUSES = new Set(['TODO', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED']);

export function useAllTasks() {
  return useQuery({
    queryKey: ['tasks', 'all'],
    queryFn: async (): Promise<GoalTaskDto[]> => {
      const { planning } = await localRepositories();
      const tasks = await planning.listTasks();
      return newestFirst(tasks.filter((task) => LOGGABLE_TASK_STATUSES.has(task.status)));
    },
  });
}

export function useLogWork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ManualLogPayload): Promise<ManualLogResponse> => {
      const { tracking } = await localRepositories();
      const session = await tracking.createManualSession({
        taskId: payload.taskId ?? null,
        ...(payload.habitId !== undefined ? { habitId: payload.habitId } : {}),
        ...(payload.localDate !== undefined ? { localDate: payload.localDate } : {}),
        durationMinutes: payload.durationMinutes,
        resultNote: payload.resultNote?.trim() || null,
      });
      return { id: session.id };
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}
