import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, withLocalData } from '@/local-data/access';
import type { LocalAvailabilityKind, LocalAvailabilityRule, LocalFixedCommitment } from '@/local-data/planning';
import type { TaskDto } from '@/features/today/types';
import {
  applyPlanProposal,
  createPlanProposals,
  loadPlacementOptions,
  loadPlanningCalendar,
  loadPlanningToday,
  loadScheduleDraft,
  placeAction,
  rejectPlanProposal,
  scheduleAction,
  unscheduleAction,
} from './planning-read-model';
import type {
  ApplyPlanProposalInput,
  PlaceActionInput,
  PlacementOptionDto,
  PlanProposalDto,
  PlanningCalendarDto,
  ScheduleActionInput,
  ScheduleDraftDto,
} from './types';

export function usePlanningCalendar(from: string, to: string) {
  return useQuery({
    queryKey: ['planning', 'calendar', from, to],
    queryFn: (): Promise<PlanningCalendarDto> =>
      withLocalData((context) => loadPlanningCalendar(context, from, to)),
  });
}

export function usePlanningToday() {
  return useQuery({
    queryKey: ['planning', 'today'],
    queryFn: (): Promise<string> => withLocalData(loadPlanningToday),
  });
}

export type WeekSchedule = { rules: LocalAvailabilityRule[]; commitments: LocalFixedCommitment[] };

/** Active free-time windows and all busy time, for viewing and editing. */
export function useWeekSchedule() {
  return useQuery({
    queryKey: ['planning', 'schedule'],
    queryFn: (): Promise<WeekSchedule> =>
      withLocalData(async ({ repositories: { planning } }) => ({
        rules: await planning.listAvailabilityRules(true),
        commitments: await planning.listFixedCommitments(),
      })),
  });
}

export type FreeTimeInput = { days: number[]; kind: LocalAvailabilityKind; startTime: string; endTime: string };

/** Adds one window per chosen day, or changes the window `id` (one day). */
export function useSaveFreeTime(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ days, ...window }: FreeTimeInput) =>
      withLocalData(async ({ repositories: { planning } }) => {
        if (id) await planning.updateAvailabilityRule(id, { ...window, dayOfWeek: days[0] });
        else await planning.createAvailabilityBatch({
          availabilityRules: days.map((dayOfWeek) => ({ ...window, dayOfWeek, source: 'MANUAL' })),
          fixedCommitments: [],
        });
      }),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** Removing a window only deactivates it, like every other rule change. */
export function useRemoveFreeTime() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      withLocalData(({ repositories: { planning } }) => planning.updateAvailabilityRule(id, { active: false })),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** `date` for a one-off block, otherwise one weekly block per chosen day. */
export type BusyTimeInput = { title: string; date: string | null; days: number[]; startTime: string; endTime: string };

export function useSaveBusyTime(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ title, date, days, startTime, endTime }: BusyTimeInput) =>
      withLocalData(async ({ repositories: { planning } }) => {
        const blocks = date
          ? [{ title, date, dayOfWeek: null, startTime, endTime }]
          : days.map((dayOfWeek) => ({ title, date: null, dayOfWeek, startTime, endTime }));
        if (id) await planning.updateFixedCommitment(id, blocks[0]);
        else await planning.createAvailabilityBatch({
          availabilityRules: [],
          fixedCommitments: blocks.map((block) => ({ ...block, source: 'MANUAL' })),
        });
      }),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useDeleteBusyTime() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      withLocalData(({ repositories: { planning } }) => planning.deleteFixedCommitment(id)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** The previous day stays on screen while another day loads. */
export function useScheduleDraft(input: { taskId?: string; habitId?: string; date: string | null }) {
  return useQuery({
    queryKey: ['planning', 'schedule-draft', input.taskId, input.habitId, input.date],
    queryFn: (): Promise<ScheduleDraftDto> => withLocalData((context) => loadScheduleDraft(context, input)),
    placeholderData: keepPreviousData,
  });
}

export function useScheduleAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ScheduleActionInput): Promise<TaskDto> =>
      withLocalData((context) => scheduleAction(context, input)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function usePlacementOptions() {
  return useQuery({
    queryKey: ['planning', 'placement-options'],
    queryFn: (): Promise<PlacementOptionDto[]> => withLocalData(loadPlacementOptions),
  });
}

export function usePlaceAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PlaceActionInput): Promise<TaskDto> =>
      withLocalData((context) => placeAction(context, input)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useUnscheduleAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string): Promise<TaskDto> =>
      withLocalData((context) => unscheduleAction(context, taskId)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** Builds deterministic, unsaved proposals; nothing changes until Apply. */
export function useBuildPlan() {
  return useMutation({
    mutationFn: ({
      habitIds,
      date,
      horizonDays,
    }: {
      habitIds: string[];
      date: string;
      horizonDays: number;
    }): Promise<PlanProposalDto[]> =>
      withLocalData(async (context) => {
        return createPlanProposals(context, { habitIds, date, horizonDays });
      }),
  });
}

export function useApplyPlanProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ proposal, input }: { proposal: PlanProposalDto; input: ApplyPlanProposalInput }) =>
      withLocalData((context) => applyPlanProposal(context, proposal, input)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** Rejecting discards the unsaved proposal; it never touches stored data. */
export function useRejectPlanProposal() {
  return useMutation({
    mutationFn: async (proposal: PlanProposalDto) => rejectPlanProposal(proposal),
  });
}
