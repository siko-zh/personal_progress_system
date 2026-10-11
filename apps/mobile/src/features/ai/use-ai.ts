import { useMutation } from '@tanstack/react-query';

import { apiPost } from '@/api/client';
import type { PlanProposalDto } from '@/features/planning/types';

export type HabitProposalDto = {
  title: string;
  measurementType: 'TIME' | 'COUNT' | 'BOOLEAN' | 'OPTIONAL_RESULT';
  frequencyType: 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH';
  frequencyValue: number | null;
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: 'MINUTES' | 'HOURS' | 'TASKS' | 'TIMES' | null;
  areaId: string | null;
  areaTitle: string | null;
  suggestedAreaTitle: string | null;
  warnings: string[];
};

export function useHabitProposal() {
  return useMutation({
    mutationFn: (text: string) => apiPost<HabitProposalDto>('/ai/habit-proposals', { text }),
  });
}

export type NaturalLanguagePlanInput = {
  text: string;
  date: string;
  horizonDays: number;
};

export type NaturalLanguagePlanDto = {
  interpretation: string;
  proposals: PlanProposalDto[];
  warnings: string[];
};

export function useNaturalLanguagePlan() {
  return useMutation({
    mutationFn: (input: NaturalLanguagePlanInput) =>
      apiPost<NaturalLanguagePlanDto>('/ai/plan-proposals', input),
  });
}

export type ProposedWindowDto = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  title: string | null;
};

export type AvailabilityProposalDto = {
  available: ProposedWindowDto[];
  preferred: ProposedWindowDto[];
  avoid: ProposedWindowDto[];
  fixed: ProposedWindowDto[];
  constraints: string[];
  warnings: string[];
};

export function useAvailabilityParse() {
  return useMutation({
    mutationFn: (text: string) =>
      apiPost<AvailabilityProposalDto>('/ai/availability-parse', { text }),
  });
}

export type ChangeProposalDto = {
  id: string;
  targetEntity: string;
  entityId: string;
  requestedChanges: Record<string, unknown>;
  validationResult: { valid: boolean; errors: string[] };
  beforeSnapshot: Record<string, unknown>;
  afterSnapshot: Record<string, unknown>;
  status: string;
  createdAt: string;
};

export function useProposeChange() {
  return useMutation({
    mutationFn: ({ entityId, text }: { entityId: string; text: string }) =>
      apiPost<ChangeProposalDto>('/ai/change-proposals', {
        targetEntity: 'HABIT',
        entityId,
        text,
      }),
  });
}

export function useConfirmChange() {
  return useMutation({
    mutationFn: (proposalId: string) =>
      apiPost<ChangeProposalDto>(`/ai/change-proposals/${proposalId}/confirm`, {}),
  });
}

export function useRejectChange() {
  return useMutation({
    mutationFn: (proposalId: string) =>
      apiPost<ChangeProposalDto>(`/ai/change-proposals/${proposalId}/reject`, {}),
  });
}

export type AvailabilityKind = 'AVAILABLE' | 'PREFERRED' | 'AVOID';

export function useSaveAvailability() {
  return useMutation({
    mutationFn: async (proposal: AvailabilityProposalDto) => {
      let saved = 0;
      const saveRule = (window: ProposedWindowDto, kind: AvailabilityKind) =>
        apiPost<unknown>('/availability/rules', {
          dayOfWeek: window.dayOfWeek,
          startTime: window.startTime,
          endTime: window.endTime,
          kind,
          source: 'NATURAL_LANGUAGE',
        }).then(() => {
          saved += 1;
        });
      for (const window of proposal.available) {
        await saveRule(window, 'AVAILABLE');
      }
      for (const window of proposal.preferred) {
        await saveRule(window, 'PREFERRED');
      }
      for (const window of proposal.avoid) {
        await saveRule(window, 'AVOID');
      }
      for (const window of proposal.fixed) {
        await apiPost<unknown>('/availability/commitments', {
          title: window.title ?? 'Fixed commitment',
          dayOfWeek: window.dayOfWeek,
          startTime: window.startTime,
          endTime: window.endTime,
          source: 'NATURAL_LANGUAGE',
        }).then(() => {
          saved += 1;
        });
      }
      return saved;
    },
  });
}
