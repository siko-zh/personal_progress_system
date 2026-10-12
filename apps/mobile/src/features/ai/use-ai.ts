import { useMutation, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, withLocalData } from '@/local-data/access';
import { createLocalId } from '@/local-data/id';
import { getPlanningModel } from '@/local-data/ai/model';
import {
  parseAvailability,
  proposeHabit,
  proposeHabitChange,
  selectHabitsForPlan,
  validateHabitChange,
  type AvailabilityProposal,
  type HabitChange,
  type HabitProposal,
  type ProposedWindow,
} from '@/local-data/ai/proposals';
import { LocalPlanningEntityNotFoundError, InvalidLocalPlanningDataError } from '@/local-data/planning';
import { createPlanProposals, loadPlanningCalendar, planningHorizon } from '@/features/planning/planning-read-model';
import type { PlanProposalDto } from '@/features/planning/types';
import { addDays } from '@/local-data/time';

export type HabitProposalDto = HabitProposal;

/** AI interprets the text; area matching and validation happen on-device. */
export function useHabitProposal() {
  return useMutation({
    mutationFn: (text: string): Promise<HabitProposalDto> =>
      withLocalData(async (context) =>
        proposeHabit(getPlanningModel(), text, await context.repositories.planning.listAreas()),
      ),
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

/**
 * AI only selects which unscheduled habits the request refers to; dates,
 * times and conflicts come from the deterministic local planner.
 */
export function useNaturalLanguagePlan() {
  return useMutation({
    mutationFn: (input: NaturalLanguagePlanInput): Promise<NaturalLanguagePlanDto> =>
      withLocalData(async (context) => {
        const horizonDays = planningHorizon(input.horizonDays);
        const calendar = await loadPlanningCalendar(
          context,
          input.date,
          addDays(input.date, horizonDays - 1),
        );
        const activeHabits = new Map(
          (await context.repositories.planning.listHabits({ active: true })).map((habit) => [
            habit.id,
            habit,
          ]),
        );
        const habits = calendar.unscheduledHabits
          .map((habit) => activeHabits.get(habit.id))
          .filter((habit): habit is NonNullable<typeof habit> => habit !== undefined);
        const selection = await selectHabitsForPlan(
          getPlanningModel(),
          input.text,
          { startDate: input.date, days: horizonDays },
          habits,
        );
        const proposals = await createPlanProposals(context, {
          habitIds: selection.habitIds,
          date: input.date,
          horizonDays,
        });
        return {
          interpretation: selection.interpretation,
          proposals,
          warnings: [...new Set(proposals.flatMap((proposal) => proposal.warnings))],
        };
      }),
  });
}

export type ProposedWindowDto = ProposedWindow;

export type AvailabilityProposalDto = AvailabilityProposal;

export function useAvailabilityParse() {
  return useMutation({
    mutationFn: (text: string): Promise<AvailabilityProposalDto> =>
      parseAvailability(getPlanningModel(), text),
  });
}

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

/** Produces an unsaved before/after diff for the user to confirm or reject. */
export function useProposeChange() {
  return useMutation({
    mutationFn: ({ entityId, text }: { entityId: string; text: string }): Promise<ChangeProposalDto> =>
      withLocalData(async (context) => {
        const habit = await context.repositories.planning.getHabit(entityId);
        if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', entityId);
        const proposal = await proposeHabitChange(getPlanningModel(), habit, text);
        return {
          id: createLocalId(),
          targetEntity: 'HABIT',
          entityId,
          requestedChanges: proposal.requestedChanges,
          changes: proposal.changes,
          validationResult: proposal.validationResult,
          beforeSnapshot: proposal.beforeSnapshot,
          afterSnapshot: proposal.afterSnapshot,
          status: 'PENDING',
          createdAt: context.clock(),
        };
      }),
  });
}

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
