import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPatch, apiPost } from '@/api/client';
import type { CreateHabitPayload, HabitDto, UpdateHabitPayload } from './types';

export function useAreaHabits(areaId: string | null) {
  return useQuery({
    queryKey: ['habits', 'byArea', areaId],
    queryFn: () => apiGet<HabitDto[]>(`/habits?areaId=${areaId}&active=true`),
    enabled: areaId !== null,
  });
}

export function useHabit(habitId: string | null) {
  return useQuery({
    queryKey: ['habits', habitId],
    queryFn: () => apiGet<HabitDto>(`/habits/${habitId}`),
    enabled: habitId !== null,
  });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateHabitPayload) => apiPost<HabitDto>('/habits', payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] });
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
    },
  });
}
