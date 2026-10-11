import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPatch, apiPost, apiPut } from '@/api/client';
import type {
  CreateHabitPayload,
  HabitDto,
  HabitEntryDto,
  LogHabitEntryPayload,
  UpdateHabitPayload,
} from './types';

export function useAreaHabits(areaId: string | null) {
  return useQuery({
    queryKey: ['habits', 'byArea', areaId],
    queryFn: () => apiGet<HabitDto[]>(`/habits?areaId=${areaId}&active=true`),
    enabled: areaId !== null,
  });
}

export function useGoalHabits(goalId: string | null) {
  return useQuery({
    queryKey: ['habits', 'byGoal', goalId],
    queryFn: () => apiGet<HabitDto[]>(`/habits?goalId=${goalId}&active=true`),
    enabled: goalId !== null,
  });
}

export function useHabit(habitId: string | null) {
  return useQuery({
    queryKey: ['habits', habitId],
    queryFn: () => apiGet<HabitDto>(`/habits/${habitId}`),
    enabled: habitId !== null,
  });
}

export function useHabitEntries(habitId: string | null) {
  return useQuery({
    queryKey: ['habits', habitId, 'entries'],
    queryFn: () => apiGet<HabitEntryDto[]>(`/habits/${habitId}/entries`),
    enabled: habitId !== null,
  });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateHabitPayload) => apiPost<HabitDto>('/habits', payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ habitId, payload }: { habitId: string; payload: UpdateHabitPayload }) =>
      apiPatch<HabitDto>(`/habits/${habitId}`, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useLogHabitEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LogHabitEntryPayload) => {
      const { habitId, localDate, ...body } = payload;
      return apiPut<HabitEntryDto>(`/habits/${habitId}/entries/${localDate}`, body);
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['dashboard'] });
      const previous = queryClient.getQueryData<import('@/features/today/types').DashboardTodayDto>([
        'dashboard',
        'today',
      ]);
      if (previous?.todayHabits) {
        queryClient.setQueryData(['dashboard', 'today'], {
          ...previous,
          todayHabits: previous.todayHabits.map((habit) =>
            habit.id === payload.habitId
              ? {
                  ...habit,
                  entryStatus: payload.status,
                  skipReason: payload.skipReason ?? null,
                  todayValue:
                    payload.value != null
                      ? Math.max(habit.todayValue, payload.value)
                      : habit.todayValue,
                }
              : habit,
          ),
        });
      }
      return { previous };
    },
    onError: (_error, _payload, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['dashboard', 'today'], context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
      void queryClient.invalidateQueries({ queryKey: ['recovery'] });
    },
  });
}
