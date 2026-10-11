import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPost } from '@/api/client';
import type { TaskDto } from '@/features/today/types';
import type { ApplyPlanProposalInput, PlanProposalDto, PlanningCalendarDto, ScheduleActionInput } from './types';

export function usePlanningCalendar(from: string, to: string) {
  return useQuery({
    queryKey: ['planning', 'calendar', from, to],
    queryFn: () => apiGet<PlanningCalendarDto>(`/planning/calendar?from=${from}&to=${to}`),
  });
}

export function useScheduleAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ScheduleActionInput) =>
      apiPost<TaskDto>('/planning/schedule', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['planning'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUnscheduleAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) =>
      apiPost<TaskDto>(`/planning/tasks/${taskId}/unschedule`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['planning'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useBuildPlan() {
  return useMutation({
    mutationFn: ({ habitIds, date, horizonDays }: { habitIds: string[]; date: string; horizonDays: number }) =>
      Promise.all(habitIds.map((habitId) => apiPost<PlanProposalDto>('/planning/proposals', {
        habitId,
        weekStart: date,
        horizonDays,
      }))),
  });
}

export function useApplyPlanProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ApplyPlanProposalInput) => apiPost<PlanProposalDto>(
      `/planning/proposals/${input.proposalId}/accept`,
      { slotIds: input.slotIds, slotOverrides: input.slotOverrides },
    ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['planning'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useRejectPlanProposal() {
  return useMutation({
    mutationFn: (proposalId: string) => apiPost<PlanProposalDto>(`/planning/proposals/${proposalId}/reject`, {}),
  });
}
