import { useMutation, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, withLocalData } from '@/local-data/access';
import {
  validateHabitChange,
  type AvailabilityProposal,
  type HabitChange,
  type HabitProposal,
  type ProposedWindow,
} from '@/local-data/ai/proposals';
import { LocalPlanningEntityNotFoundError, InvalidLocalPlanningDataError } from '@/local-data/planning';

export type HabitProposalDto = HabitProposal;

export type ProposedWindowDto = ProposedWindow;

export type AvailabilityProposalDto = AvailabilityProposal;

export type ChangeProposalDto = {
  id: string;
  targetEntity: 'HABIT';
  entityId: string;
  requestedChanges: Record<string, unknown>;
  changes: HabitChange;
  validationResult: { valid: boolean; errors: string[] };
  beforeSnapshot: Record<string, unknown>;
  afterSnapshot: Record<string, unknown>;
  status: 'PENDING';
  createdAt: string;
};

/** The only path from an AI change to stored data: explicit confirmation. */
export function useConfirmChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (proposal: ChangeProposalDto) =>
      withLocalData(async (context) => {
        if (
          proposal.targetEntity !== 'HABIT' ||
          proposal.status !== 'PENDING' ||
          proposal.entityId === ''
        ) {
          throw new InvalidLocalPlanningDataError('Proposal is not pending');
        }
        const habit = await context.repositories.planning.getHabit(proposal.entityId);
        if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', proposal.entityId);
        for (const [field, before] of Object.entries(proposal.beforeSnapshot)) {
          const current = (habit as unknown as Record<string, unknown>)[field] ?? null;
          if (JSON.stringify(current) !== JSON.stringify(before)) {
            throw new InvalidLocalPlanningDataError(
              'The habit changed after this proposal was created. Request a new proposal.',
            );
          }
        }
        const validated = validateHabitChange(
          JSON.stringify({ changes: proposal.requestedChanges }),
          habit,
        );
        if (!validated.validationResult.valid) {
          throw new InvalidLocalPlanningDataError('Proposal did not pass validation');
        }
        return context.repositories.planning.updateHabit(
          proposal.entityId,
          validated.changes,
          'AI_PROPOSAL_CONFIRMED',
        );
      }),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

/** Rejecting discards the unsaved diff; no stored data changes. */
export function useRejectChange() {
  return useMutation({
    mutationFn: async (proposal: ChangeProposalDto) => proposal.id,
  });
}

export type AvailabilityKind = 'AVAILABLE' | 'PREFERRED' | 'AVOID';

/** Saves the confirmed availability proposal locally in one pass. */
export function useSaveAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (proposal: AvailabilityProposalDto): Promise<number> =>
      withLocalData(async (context) => {
        const { planning } = context.repositories;
        const rules: [ProposedWindowDto[], AvailabilityKind][] = [
          [proposal.available, 'AVAILABLE'],
          [proposal.preferred, 'PREFERRED'],
          [proposal.avoid, 'AVOID'],
        ];
        const availabilityRules = rules.flatMap(([windows, kind]) =>
          windows.map((window) => ({
              dayOfWeek: window.dayOfWeek,
              startTime: window.startTime,
              endTime: window.endTime,
              kind,
              source: 'NATURAL_LANGUAGE' as const,
            })),
        );
        const fixedCommitments = proposal.fixed.map((window) => ({
            title: window.title?.trim() || 'Fixed commitment',
            dayOfWeek: window.dayOfWeek,
            startTime: window.startTime,
            endTime: window.endTime,
            source: 'NATURAL_LANGUAGE' as const,
          }));
        const saved = await planning.createAvailabilityBatch({
          availabilityRules,
          fixedCommitments,
        });
        return saved.availabilityRules.length + saved.fixedCommitments.length;
      }),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}
