import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, localRepositories, withLocalData } from '@/local-data/access';
import { loadTodayDashboard } from './today-read-model';
import { addDays, startOfLocalDay } from '@/local-data/time';
import type { DashboardTodayDto, WorkSessionDto } from './types';

const TODAY_KEY = ['dashboard', 'today'];
const MIN_REFETCH_MS = 5_000;
const MAX_REFETCH_MS = 30 * 60_000;

/**
 * Milliseconds until something on Today changes by itself: an open plan block
 * ends (it becomes missed) or the local day rolls over. False without data.
 * The wait is measured from the current moment, not from `data.now`: TanStack
 * restarts the timer on refocus with data that may be old. A boundary that
 * passed meanwhile gives the 5 s minimum.
 */
export function nextTodayRefetchMs(
  data: DashboardTodayDto | undefined,
  dataUpdatedAt: number = Date.now(),
  nowMs: number = Date.now(),
): number | false {
  if (!data) return false;
  const dataNow = Date.parse(data.now);
  const current = dataNow + Math.max(0, nowMs - dataUpdatedAt);
  const boundaries: number[] = [];
  // shortcut: a midnight not after data.now is ignored (zonedDateTimeToUtc in local-data/time.ts returns
  // an hour-early start of day in zones that jump forward at midnight, e.g. America/Santiago); remove when fixed.
  const midnight = Date.parse(startOfLocalDay(addDays(data.date, 1), data.timezone));
  if (midnight > dataNow) boundaries.push(midnight);
  for (const item of data.plan) {
    const end = Date.parse(item.endsAt);
    if (item.state === 'open' && end > dataNow) boundaries.push(end);
  }
  const wait = Math.min(...boundaries) - current + 1_000;
  return Math.min(MAX_REFETCH_MS, Math.max(MIN_REFETCH_MS, wait));
}

/** Only the focused Today screen (`live`) rereads on its own; other screens use the plain query. */
export function useTodayDashboard(options?: { live?: boolean }) {
  const live = options?.live ?? false;
  return useQuery({
    queryKey: TODAY_KEY,
    queryFn: () => withLocalData(loadTodayDashboard),
    refetchInterval: live ? (query) => nextTodayRefetchMs(query.state.data, query.state.dataUpdatedAt) : false,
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
    mutationFn: async (target?: StartSessionTarget): Promise<WorkSessionDto> => {
      const { tracking } = await localRepositories();
      return tracking.startSession({
        taskId: target?.taskId ?? null,
        ...(target?.habitId !== undefined ? { habitId: target.habitId } : {}),
        title: target?.title ?? null,
        mode: target?.mode,
        ...(target?.plannedMinutes != null ? { plannedMinutes: target.plannedMinutes } : {}),
        focusMinutes: target?.focusMinutes,
        shortBreakMinutes: target?.shortBreakMinutes,
        longBreakMinutes: target?.longBreakMinutes,
        cyclesBeforeLongBreak: target?.cyclesBeforeLongBreak,
      });
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

function useSessionCommand(command: 'pause' | 'resume' | 'next-phase') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string): Promise<WorkSessionDto> => {
      const { tracking } = await localRepositories();
      if (command === 'pause') return tracking.pauseSession(sessionId);
      if (command === 'resume') return tracking.resumeSession(sessionId);
      return tracking.advanceSessionPhase(sessionId);
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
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
    mutationFn: async ({
      sessionId,
      resultNote,
      completeTask,
      durationMinutes,
    }: {
      sessionId: string;
      resultNote?: string;
      completeTask?: boolean;
      /** The person's correction of the measured time. */
      durationMinutes?: number;
    }): Promise<WorkSessionDto> => {
      const { tracking } = await localRepositories();
      return tracking.completeSession(sessionId, {
        resultNote: resultNote?.trim() || null,
        completeTask: completeTask ?? false,
        ...(durationMinutes !== undefined ? { durationMinutes } : {}),
      });
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useAbandonSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string): Promise<WorkSessionDto> => {
      const { tracking } = await localRepositories();
      return tracking.abandonSession(sessionId);
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}
