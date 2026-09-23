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

export type StartSessionTarget = {
  taskId?: string;
  habitId?: string;
};

export function useStartSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target?: StartSessionTarget) =>
      apiPost<WorkSessionDto>('/work-sessions', {
        taskId: target?.taskId ?? null,
        habitId: target?.habitId ?? null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useCompleteSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, resultNote }: { sessionId: string; resultNote?: string }) =>
      apiPost<WorkSessionDto>(`/work-sessions/${sessionId}/complete`, {
        resultNote: resultNote || null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}

export function useAbandonSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => apiPost<void>(`/work-sessions/${sessionId}/abandon`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}
