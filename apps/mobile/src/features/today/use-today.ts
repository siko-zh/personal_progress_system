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
  title?: string;
  mode?: FocusSessionMode;
  plannedMinutes?: number;
  focusMinutes?: number;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  cyclesBeforeLongBreak?: number;
};

export type FocusSessionMode = 'SIMPLE' | 'POMODORO';

export function useStartSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target?: StartSessionTarget) => {
      const payload = {
        taskId: target?.taskId ?? null,
        habitId: target?.habitId ?? null,
        ...(target?.title ? { title: target.title } : {}),
        ...(target?.mode ? { mode: target.mode } : {}),
        ...(target?.plannedMinutes != null ? { plannedMinutes: target.plannedMinutes } : {}),
        ...(target?.focusMinutes != null ? { focusMinutes: target.focusMinutes } : {}),
        ...(target?.shortBreakMinutes != null
          ? { shortBreakMinutes: target.shortBreakMinutes }
          : {}),
        ...(target?.longBreakMinutes != null ? { longBreakMinutes: target.longBreakMinutes } : {}),
        ...(target?.cyclesBeforeLongBreak != null
          ? { cyclesBeforeLongBreak: target.cyclesBeforeLongBreak }
          : {}),
      };
      return apiPost<WorkSessionDto>('/work-sessions', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

function useSessionCommand(command: 'pause' | 'resume' | 'next-phase') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) =>
      apiPost<WorkSessionDto>(`/work-sessions/${sessionId}/${command}`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function usePauseSession() {
  return useSessionCommand('pause');
}

export function useResumeSession() {
  return useSessionCommand('resume');
}

export function useNextSessionPhase() {
  return useSessionCommand('next-phase');
}

export function useCompleteSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sessionId,
      resultNote,
      completeTask,
    }: {
      sessionId: string;
      resultNote?: string;
      completeTask?: boolean;
    }) =>
      apiPost<WorkSessionDto>(`/work-sessions/${sessionId}/complete`, {
        resultNote: resultNote || null,
        completeTask: completeTask ?? false,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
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
