import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPost } from '@/api/client';
import type { HabitDto } from '@/features/habits/types';
import type { GoalTaskDto } from '@/features/goals/types';

export type ManualLogPayload = {
  habitId?: string;
  taskId?: string;
  durationMinutes: number;
  resultNote?: string;
};

export type ManualLogResponse = {
  id: string;
};

export function useAllHabits() {
  return useQuery({
    queryKey: ['habits', 'active'],
    queryFn: () => apiGet<HabitDto[]>('/habits?active=true'),
  });
}

export function useAllTasks() {
  return useQuery({
    queryKey: ['tasks', 'all'],
    queryFn: () => apiGet<GoalTaskDto[]>('/tasks'),
  });
}

export function useLogWork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ManualLogPayload) =>
      apiPost<ManualLogResponse>('/work-sessions/manual', {
        habitId: payload.habitId ?? null,
        taskId: payload.taskId ?? null,
        durationMinutes: payload.durationMinutes,
        resultNote: payload.resultNote || null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}
