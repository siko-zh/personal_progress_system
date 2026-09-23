import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPatch, apiPost } from '@/api/client';
import { hapticCommit } from '@/lib/haptics';
import type { AreaDto, GoalDto, GoalTaskDto, SkipReasonOption } from './types';

export type CreateGoalPayload = {
  title: string;
  description?: string;
};

export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: () => apiGet<GoalDto[]>('/goals'),
  });
}

export function useCreateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateGoalPayload) => apiPost<GoalDto>('/goals', payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['goals'] });
    },
  });
}

export function useAreas(goalId: string | null) {
  return useQuery({
    queryKey: ['areas', goalId],
    queryFn: () => apiGet<AreaDto[]>(`/areas?goalId=${goalId}`),
    enabled: goalId !== null,
  });
}

export function useAreaTasks(areaId: string | null) {
  return useQuery({
    queryKey: ['tasks', 'byArea', areaId],
    queryFn: () => apiGet<GoalTaskDto[]>(`/tasks?areaId=${areaId}`),
    enabled: areaId !== null,
  });
}

export function useToggleTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, completed }: { taskId: string; completed: boolean }) =>
      apiPatch<GoalTaskDto>(`/tasks/${taskId}`, {
        status: completed ? 'COMPLETED' : 'TODO',
      }),
    onSuccess: () => {
      void hapticCommit();
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useTask(taskId: string | null) {
  return useQuery({
    queryKey: ['tasks', taskId],
    queryFn: () => apiGet<GoalTaskDto>(`/tasks/${taskId}`),
    enabled: taskId !== null,
  });
}

export function useSkipReasons() {
  return useQuery({
    queryKey: ['skip-reasons'],
    queryFn: () => apiGet<SkipReasonOption[]>('/skip-reasons'),
  });
}

export function useSkipTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, skipReason }: { taskId: string; skipReason: string }) =>
      apiPatch<GoalTaskDto>(`/tasks/${taskId}`, { status: 'SKIPPED', skipReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useReopenTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => apiPatch<GoalTaskDto>(`/tasks/${taskId}`, { status: 'TODO' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
