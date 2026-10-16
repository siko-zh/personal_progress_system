import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, withLocalData } from '@/local-data/access';
import type { CreateLocalAvailabilityRule, LocalAvailabilityRule } from '@/local-data/planning';
import type { TaskDto } from '@/features/today/types';
import {
  applyPlanProposal,
  createPlanProposals,
  loadPlacementOptions,
  loadPlanningCalendar,
  loadPlanningToday,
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

export function useSaveManualAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      input: Omit<CreateLocalAvailabilityRule, 'source'>,
    ): Promise<LocalAvailabilityRule> =>
      withLocalData((context) =>
        context.repositories.planning.createAvailabilityRule({ ...input, source: 'MANUAL' }),
      ),
    onSuccess: () => invalidateLocalQueries(queryClient),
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
