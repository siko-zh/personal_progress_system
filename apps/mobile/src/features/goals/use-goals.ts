import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPatch } from '@/api/client';
import type { AreaDto, GoalDto, GoalTaskDto } from './types';

export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: () => apiGet<GoalDto[]>('/goals'),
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
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}
