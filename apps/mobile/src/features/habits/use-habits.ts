import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, localRepositories, withLocalData } from '@/local-data/access';
import { LocalPlanningEntityNotFoundError } from '@/local-data/planning';
import { newestFirst } from '@/local-data/ordering';
import { localToday } from '@/local-data/progress/evidence';
import type { DashboardTodayDto } from '@/features/today/types';
import type {
  CreateHabitPayload,
  HabitDto,
  HabitEntryDto,
  LogHabitEntryPayload,
  UpdateHabitPayload,
} from './types';

export function useGoalHabits(goalId: string | null) {
  return useQuery({
    queryKey: ['habits', 'byGoal', goalId],
    queryFn: async (): Promise<HabitDto[]> => {
      const { planning } = await localRepositories();
      return newestFirst(await planning.listHabits({ goalId, active: true }));
    },
    enabled: goalId !== null,
  });
}

export function useHabit(habitId: string | null) {
  return useQuery({
    queryKey: ['habits', habitId],
    queryFn: async (): Promise<HabitDto> => {
      const { planning } = await localRepositories();
      const habit = await planning.getHabit(habitId!);
      if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', habitId!);
      return habit;
    },
    enabled: habitId !== null,
  });
}

export function useHabitEntries(habitId: string | null) {
  return useQuery({
    queryKey: ['habits', habitId, 'entries'],
    queryFn: async (): Promise<HabitEntryDto[]> => {
      const { tracking } = await localRepositories();
      return tracking.listHabitEntries(habitId!, { from: '2000-01-01' });
    },
    enabled: habitId !== null,
  });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHabitPayload): Promise<HabitDto> => {
      const { planning } = await localRepositories();
      return planning.createHabit(payload);
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useUpdateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      habitId,
      payload,
    }: {
      habitId: string;
      payload: UpdateHabitPayload;
    }): Promise<HabitDto> => {
      const { planning } = await localRepositories();
      return planning.updateHabit(habitId, payload);
    },
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** Undoes a day's entry (e.g. a skip); recorded sessions are untouched. */
export function useUndoHabitEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ habitId, localDate }: { habitId: string; localDate?: string }) =>
      withLocalData(async (context) =>
        context.repositories.tracking.deleteHabitEntry(
          habitId,
          localDate ?? (await localToday(context)),
        ),
      ),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useLogHabitEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LogHabitEntryPayload): Promise<HabitEntryDto> =>
      withLocalData(async (context) => context.repositories.tracking.upsertHabitEntry({
        habitId: payload.habitId,
        localDate: payload.localDate ?? (await localToday(context)),
        status: payload.status,
        value: payload.value ?? null,
        note: payload.note?.trim() || null,
        skipReason: payload.skipReason ?? null,
      })),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['dashboard'] });
      const previous = queryClient.getQueryData<DashboardTodayDto>(['dashboard', 'today']);
      if (previous?.todayHabits) {
        queryClient.setQueryData(['dashboard', 'today'], {
          ...previous,
          // dataUpdatedAt moves to now with this write; the anchor clock must follow.
          now: new Date().toISOString(),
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
    onSettled: () => invalidateLocalQueries(queryClient),
  });
}
