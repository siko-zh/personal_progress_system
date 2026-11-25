import type { LocalDataContext } from '@/local-data/bootstrap';
import { withLocalData } from '@/local-data/access';
import { createLocalId } from '@/local-data/id';
import { getPlanningModel, type StructuredModel } from '@/local-data/ai/model';
import {
  parseAvailability,
  proposeHabit,
  proposeHabitChange,
  routeAssistantRequest,
  selectHabitsForPlan,
} from '@/local-data/ai/proposals';
import { LocalPlanningEntityNotFoundError } from '@/local-data/planning';
import { addDays } from '@/local-data/time';
import { createPlanProposals, loadPlanningCalendar, loadPlanningToday, planningHorizon } from '@/features/planning/planning-read-model';
import type { PlanProposalDto } from '@/features/planning/types';
import type { AvailabilityProposalDto, ChangeProposalDto, HabitProposalDto } from './use-ai';

export type AssistantResult =
  | { kind: 'habit'; proposal: HabitProposalDto }
  | { kind: 'availability'; proposal: AvailabilityProposalDto }
  | { kind: 'plan'; interpretation: string; proposals: PlanProposalDto[] }
  | { kind: 'change'; proposal: ChangeProposalDto }
  | { kind: 'unknown' };

/**
 * AI only selects which unscheduled habits the request refers to; dates,
 * times and conflicts come from the deterministic local planner.
 */
async function planFromText(
  context: LocalDataContext,
  model: StructuredModel,
  text: string,
  horizonDays: number,
): Promise<AssistantResult> {
  const date = await loadPlanningToday(context);
  const days = planningHorizon(horizonDays);
  const calendar = await loadPlanningCalendar(context, date, addDays(date, days - 1));
  const active = new Map(
    (await context.repositories.planning.listHabits({ active: true })).map((habit) => [habit.id, habit]),
  );
  const habits = calendar.unscheduledHabits
    .map((habit) => active.get(habit.id))
    .filter((habit): habit is NonNullable<typeof habit> => habit !== undefined);
  const selection = await selectHabitsForPlan(model, text, { startDate: date, days }, habits);
  const proposals = await createPlanProposals(context, { habitIds: selection.habitIds, date, horizonDays: days });
  return { kind: 'plan', interpretation: selection.interpretation, proposals };
}

/** An unsaved before/after diff for the user to confirm or reject. */
async function changeFromText(
  context: LocalDataContext,
  model: StructuredModel,
  habitId: string,
  text: string,
): Promise<AssistantResult> {
  const habit = await context.repositories.planning.getHabit(habitId);
  if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', habitId);
  const proposal = await proposeHabitChange(model, habit, text);
  return {
    kind: 'change',
    proposal: {
      id: createLocalId(),
      targetEntity: 'HABIT',
      entityId: habitId,
      requestedChanges: proposal.requestedChanges,
      changes: proposal.changes,
      validationResult: proposal.validationResult,
      beforeSnapshot: proposal.beforeSnapshot,
      afterSnapshot: proposal.afterSnapshot,
      status: 'PENDING',
      createdAt: context.clock(),
    },
  };
}

/**
 * One request to the Assistant (AST001): the model first says which kind of
 * request it is, then the existing validated flow builds an unsaved proposal.
 * Nothing is stored until the user applies it.
 */
export function runAssistantRequest(text: string): Promise<AssistantResult> {
  return withLocalData(async (context) => {
    const model = getPlanningModel();
    const { planning } = context.repositories;
    const route = await routeAssistantRequest(model, text, await planning.listHabits({ active: true }));
    switch (route.action) {
      case 'create_habit': {
        const [areas, goals] = await Promise.all([planning.listAreas(), planning.listGoals()]);
        const activeGoals = goals.filter((goal) => goal.status === 'ACTIVE');
        return { kind: 'habit', proposal: await proposeHabit(model, text, areas, activeGoals) };
      }
      case 'availability':
        return { kind: 'availability', proposal: await parseAvailability(model, text) };
      case 'plan':
        return planFromText(context, model, text, route.horizonDays);
      case 'change_habit':
        return changeFromText(context, model, route.habitId!, text);
      default:
        return { kind: 'unknown' };
    }
  });
}
