import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPost } from '@/api/client';
import type { DashboardTodayDto, WorkSessionDto } from './types';

const TODAY_KEY = ['dashboard', 'today'];

export function useTodayDashboard() {
  return useQuery({
    queryKey: TODAY_KEY,
    queryFn: () => apiGet<DashboardTodayDto>('/dashboard/today'),
  });
}

export function useStartSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId?: string) =>
      apiPost<WorkSessionDto>('/work-sessions', taskId ? { taskId } : {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useCompleteSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) =>
      apiPost<WorkSessionDto>(`/work-sessions/${sessionId}/complete`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
