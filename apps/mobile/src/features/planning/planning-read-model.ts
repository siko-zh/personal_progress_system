import type { LocalDataContext } from '@/local-data/bootstrap';
import { createLocalId } from '@/local-data/id';
import { assertDateOrder } from '@/local-data/planning-validation';
import { newestFirst } from '@/local-data/ordering';
import {
  InvalidLocalPlanningDataError,
  LocalPlanningEntityNotFoundError,
  type LocalHabit,
  type LocalTask,
} from '@/local-data/planning';
import {
  canPlace,
  carveSeeds,
  checkManualPlacement,
  commitmentApplies,
  freeWindows,
  hasConflict,
  isOutsideFreeTime,
  minimumSlotMinutes,
  occupiesCalendar,
  scheduledOnDate,
  selectCandidates,
  sessionsNeeded,
  slotMinutes,
  type PlanningConstraints,
} from '@/local-data/planning-engine';
import { requireWorkspace } from '@/local-data/progress/evidence';
import { isScheduledTaskDone, isScheduledTaskSkipped } from '@/local-data/missed-actions';
import { countsAsHabitProgress, habitGoalId } from '@/local-data/progress/activity';
import { pinnedWeekdays } from '@/local-data/habit-frequency';
import {
  addDays,
  daysBetween,
  isoDayOfWeek,
  localDateOf,
  localTimeOf,
  minutesOfDay,
  startOfLocalDay,
  timeOfDay,
  zonedDateTimeToUtc,
} from '@/local-data/time';
import type { LocalHabitEntry } from '@/local-data/tracking';
import { loadRecoveryStatus } from '@/features/recovery/recovery-read-model';
import type {
  ApplyPlanProposalInput,
  CalendarDayDto,
  PlaceActionInput,
  PlacementOptionDto,
  PlanningCalendarDto,
  PlanProposalDto,
  ScheduleActionInput,
  ScheduleDraftDto,
  UnscheduledHabitDto,
} from './types';

const MAX_RANGE_DAYS = 31;
const NON_TIME_SLOT_MINUTES = 30;
const COVERED = 'The requested recurrence is already covered in this horizon';

/** Minutes and counts take time; a yes / no habit is marked, not given a time block. */
function needsTimeBlocks(habit: LocalHabit): boolean {
  return habit.measurementType === 'TIME' || habit.measurementType === 'COUNT';
}

// Pending proposals are deliberately session-local, not product data. Their
// lifecycle prevents replay; persisted tasks remain the source of truth.
type PlanProposalState = {
  context: LocalDataContext;
  habitSnapshot: string;
  timezone: string;
  from: string;
  to: string;
  targetSessions: number;
  status: string;
  inFlight: boolean;
};
const proposalStates = new WeakMap<PlanProposalDto, PlanProposalState>();

export function planningHorizon(days: number): number {
  if (!Number.isInteger(days) || days < 1 || days > 7) {
    throw new InvalidLocalPlanningDataError('Proposal horizon must contain between 1 and 7 days');
  }
  return days;
}

/** Sessions a habit asks for in [from, from + days): pinned weekdays count only when they occur. */
function requestedSessions(habit: LocalHabit, from: string, horizonDays: number): number {
  const weekdays = pinnedWeekdays(habit);
  if (weekdays) {
    let occurrences = 0;
    for (let offset = 0; offset < horizonDays; offset += 1) {
      if (weekdays.includes(isoDayOfWeek(addDays(from, offset)))) occurrences += 1;
    }
    return occurrences;
  }
  return Math.min(sessionsNeeded(habit), horizonDays);
}

function occurrenceDates(
  habitId: string,
  from: string,
  to: string,
  constraints: PlanningConstraints,
  entries: readonly LocalHabitEntry[],
): Set<string> {
  const dates = new Set(
    constraints.tasks
      .filter((task) => task.habitId === habitId && occupiesCalendar(task))
      .map((task) => localDateOf(task.scheduledStart!, constraints.timezone))
      .filter((date) => date >= from && date <= to),
  );
  for (const entry of entries) {
    if (
      entry.habitId === habitId &&
      entry.localDate >= from &&
      entry.localDate <= to &&
      countsAsHabitProgress(entry)
    ) {
      dates.add(entry.localDate);
    }
  }
  return dates;
}

async function loadConstraints(context: LocalDataContext): Promise<PlanningConstraints> {
  const workspace = await requireWorkspace(context);
  const { planning } = context.repositories;
  const [rules, commitments, tasks] = await Promise.all([
    planning.listAvailabilityRules(true),
    planning.listFixedCommitments(),
    planning.listTasks(),
  ]);
  return { timezone: workspace.timezone, rules, commitments, tasks };
}

function hasAvailability(constraints: PlanningConstraints): boolean {
  return constraints.rules.some((rule) => rule.active && rule.kind === 'AVAILABLE');
}

function day(date: string, constraints: PlanningConstraints): CalendarDayDto {
  const actions = constraints.tasks
    .filter((task) => scheduledOnDate(task, date, constraints.timezone))
    .sort((left, right) => left.scheduledStart!.localeCompare(right.scheduledStart!));
  const windows = freeWindows(date, constraints);
  return {
    date,
    fixedCommitments: constraints.commitments
      .filter((commitment) => commitmentApplies(commitment, date))
      .map((commitment) => ({
        id: commitment.id,
        title: commitment.title,
        startTime: commitment.startTime,
        endTime: commitment.endTime,
        recurring: commitment.recurring,
      }))
      .sort((left, right) => left.startTime.localeCompare(right.startTime)),
    scheduledActions: actions,
    freeWindows: windows.map(({ startTime, endTime, durationMinutes, preferred }) => ({
      startTime,
      endTime,
      durationMinutes,
      preferred,
    })),
    availableMinutes: windows.reduce((sum, window) => sum + window.durationMinutes, 0),
    overloaded: actions.some((task) => hasConflict(task, constraints)),
    // Only worth saying once free time is marked; otherwise every action would be "outside".
    outsideFreeTime: hasAvailability(constraints)
      ? actions.filter((task) => isOutsideFreeTime(task, constraints)).map((task) => task.id)
      : [],
  };
}

function toUnscheduledHabit(habit: LocalHabit, areaGoals: ReadonlyMap<string, string>): UnscheduledHabitDto {
  return {
    goalId: habitGoalId(habit, areaGoals),
    id: habit.id,
    title: habit.title,
    normalTarget: habit.normalTarget,
    minimumTarget: habit.minimumTarget,
    targetUnit: habit.targetUnit,
    priority: habit.priority,
  };
}

/** Local equivalent of the former `GET /planning/calendar` (1–31 local days). */
export async function loadPlanningCalendar(
  context: LocalDataContext,
  from: string,
  to: string,
): Promise<PlanningCalendarDto> {
  assertDateOrder(from, to);
  const span = daysBetween(from, to);
  if (span < 0 || span >= MAX_RANGE_DAYS) {
    throw new InvalidLocalPlanningDataError('Planning range must contain between 1 and 31 days');
  }
  const constraints = await loadConstraints(context);
  const { planning, tracking } = context.repositories;
  const [entries, sessions, activeHabits, goals, areas] = await Promise.all([
    tracking.listAllHabitEntries({ from, to }),
    tracking.listSessionsBetween(
      startOfLocalDay(from, constraints.timezone),
      startOfLocalDay(addDays(to, 1), constraints.timezone),
    ),
    planning.listHabits({ active: true }),
    planning.listGoals(),
    planning.listAreas(),
  ]);
  const workSources = { sessions, entries };
  const days: CalendarDayDto[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const built = day(date, constraints);
    days.push({
      ...built,
      scheduledActions: built.scheduledActions.map((task) => {
        if (task.status === 'COMPLETED' || task.status === 'SKIPPED') return task;
        if (isScheduledTaskDone(task, date, workSources, constraints.timezone)) {
          return { ...task, status: 'COMPLETED' as const };
        }
        if (isScheduledTaskSkipped(task, date, workSources)) {
          return { ...task, status: 'SKIPPED' as const };
        }
        return task;
      }),
    });
  }

  const habits = newestFirst(activeHabits.filter(needsTimeBlocks));
  const areaGoals = new Map(areas.map((area) => [area.id, area.goalId]));

  return {
    from,
    to,
    timezone: constraints.timezone,
    now: context.clock(),
    hasAvailability: hasAvailability(constraints),
    days,
    tracks: Object.fromEntries(goals.map((goal) => [goal.id, { title: goal.title, color: goal.color }])),
    unscheduledTasks: newestFirst(
      constraints.tasks.filter(
        (task) =>
          task.scheduledStart === null && (task.status === 'TODO' || task.status === 'IN_PROGRESS'),
      ),
    ),
    unscheduledHabits: habits
      .filter(
        (habit) =>
          occurrenceDates(habit.id, from, to, constraints, entries).size <
          requestedSessions(habit, from, span + 1),
      )
      .map((habit) => toUnscheduledHabit(habit, areaGoals)),
  };
}

/** Current local date follows the editable workspace timezone, not the device timezone. */
export async function loadPlanningToday(context: LocalDataContext): Promise<string> {
  const workspace = await requireWorkspace(context);
  return localDateOf(context.clock(), workspace.timezone);
}

function targetMinutes(habit: LocalHabit, version: ScheduleActionInput['targetVersion']): number {
  if (habit.measurementType !== 'TIME') return NON_TIME_SLOT_MINUTES;
  const value = version === 'MINIMUM' ? habit.minimumTarget : habit.normalTarget;
  if (value === null) {
    throw new InvalidLocalPlanningDataError('Habit does not define the requested target version');
  }
  return value;
}

/** Minimum minutes only make sense for time habits and never exceed the plan. */
function taskMinimum(habit: LocalHabit, plannedMinutes: number): number | null {
  if (habit.measurementType !== 'TIME' || habit.minimumTarget === null) return null;
  return Math.min(habit.minimumTarget, plannedMinutes);
}

const TAKEN_TIME = 'This time overlaps busy time or another plan';

/**
 * Manual scheduling: the user's own choice may lie outside the marked free
 * time but never on fixed time or another plan (owner decision 2026-10-16).
 * Schedules the task (or a new habit task) atomically.
 */
export async function scheduleAction(
  context: LocalDataContext,
  input: ScheduleActionInput,
): Promise<LocalTask> {
  assertDateOrder(input.date, null);
  if (Boolean(input.taskId) === Boolean(input.habitId)) {
    throw new InvalidLocalPlanningDataError('Exactly one of taskId or habitId must be provided');
  }
  if (minutesOfDay(input.endTime) <= minutesOfDay(input.startTime)) {
    throw new InvalidLocalPlanningDataError('Scheduled action must end after it starts');
  }
  const constraints = await loadConstraints(context);
  const { planning } = context.repositories;
  const scheduledStart = zonedDateTimeToUtc(input.date, input.startTime, constraints.timezone);
  const scheduledEnd = zonedDateTimeToUtc(input.date, input.endTime, constraints.timezone);

  if (input.taskId) {
    const task = await planning.getTask(input.taskId);
    if (!task) throw new LocalPlanningEntityNotFoundError('Task', input.taskId);
    if (!checkManualPlacement(input.date, input.startTime, input.endTime, constraints, task.id).fits) {
      throw new InvalidLocalPlanningDataError(TAKEN_TIME);
    }
    return planning.updateTask(task.id, { scheduledStart, scheduledEnd, scheduleSource: 'MANUAL' });
  }

  const habit = await planning.getHabit(input.habitId!);
  if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', input.habitId!);
  const minutes = targetMinutes(habit, input.targetVersion);
  if (minutesOfDay(input.endTime) - minutesOfDay(input.startTime) < minutes) {
    throw new InvalidLocalPlanningDataError(
      'Selected slot is shorter than the requested target version',
    );
  }
  if (!checkManualPlacement(input.date, input.startTime, input.endTime, constraints).fits) {
    throw new InvalidLocalPlanningDataError(TAKEN_TIME);
  }
  return planning.createTask({
    title: habit.title,
    goalId: habit.goalId,
    areaId: habit.areaId,
    habitId: habit.id,
    estimatedMinutes: minutes,
    minimumMinutes: taskMinimum(habit, minutes),
    priority: habit.priority,
    scheduledStart,
    scheduledEnd,
    scheduleSource: 'MANUAL',
  });
}

export async function unscheduleAction(context: LocalDataContext, taskId: string): Promise<LocalTask> {
  return context.repositories.planning.updateTask(taskId, {
    scheduledStart: null,
    scheduledEnd: null,
  });
}

const DEFAULT_TASK_MINUTES = 60;

/** How long a task stays when it is placed: its planned length, else its estimate. */
function taskMinutes(task: LocalTask): number {
  if (task.scheduledStart && task.scheduledEnd) {
    return Math.round((Date.parse(task.scheduledEnd) - Date.parse(task.scheduledStart)) / 60_000);
  }
  return task.estimatedMinutes ?? DEFAULT_TASK_MINUTES;
}

/** A habit is placed at its normal target, or at its minimum when only that is set. */
function habitPlacement(habit: LocalHabit): { minutes: number; targetVersion: ScheduleActionInput['targetVersion'] } {
  if (habit.measurementType !== 'TIME') return { minutes: NON_TIME_SLOT_MINUTES, targetVersion: 'NORMAL' };
  if (habit.normalTarget === null && habit.minimumTarget !== null) {
    return { minutes: habit.minimumTarget, targetVersion: 'MINIMUM' };
  }
  return { minutes: habit.normalTarget ?? NON_TIME_SLOT_MINUTES, targetVersion: 'NORMAL' };
}

/** Length, free windows and the current time for choosing when a habit or task happens. */
export async function loadScheduleDraft(
  context: LocalDataContext,
  input: { taskId?: string; habitId?: string; date: string | null },
): Promise<ScheduleDraftDto> {
  const constraints = await loadConstraints(context);
  const { planning } = context.repositories;
  const { timezone } = constraints;
  const now = context.clock();
  const today = localDateOf(now, timezone);
  const task = input.taskId ? await planning.getTask(input.taskId) : null;
  if (input.taskId && !task) throw new LocalPlanningEntityNotFoundError('Task', input.taskId);
  const current = task?.scheduledStart
    ? { date: localDateOf(task.scheduledStart, timezone), startTime: localTimeOf(task.scheduledStart, timezone) }
    : null;
  const date = input.date ?? (current && current.date >= today ? current.date : today);
  assertDateOrder(date, null);
  const day = {
    date,
    today,
    windows: freeWindows(date, constraints, task?.id ?? null).map(({ startTime, endTime }) => ({ startTime, endTime })),
    notBefore: date === today ? minutesOfDay(localTimeOf(now, timezone)) : 0,
    current,
  };
  if (task) return { ...day, title: task.title, minutes: taskMinutes(task), version: 'NORMAL', minimumMinutes: null };

  const habit = await planning.getHabit(input.habitId ?? '');
  if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', input.habitId ?? '');
  const { minutes, targetVersion } = habitPlacement(habit);
  const minimum = targetVersion === 'NORMAL' ? taskMinimum(habit, minutes) : null;
  return {
    ...day,
    title: habit.title,
    minutes,
    version: targetVersion,
    minimumMinutes: minimum !== null && minimum < minutes ? minimum : null,
  };
}

/** Habits and tasks without a time that can be put on a chosen time of the Calendar. */
export async function loadPlacementOptions(context: LocalDataContext): Promise<PlacementOptionDto[]> {
  const { planning } = context.repositories;
  const [habits, tasks] = await Promise.all([planning.listHabits({ active: true }), planning.listTasks()]);
  return [
    ...newestFirst(habits.filter(needsTimeBlocks)).map((habit) => ({
      kind: 'habit' as const,
      id: habit.id,
      title: habit.title,
      minutes: habitPlacement(habit).minutes,
    })),
    ...newestFirst(tasks.filter((task) => task.status === 'TODO' && task.scheduledStart === null)).map((task) => ({
      kind: 'task' as const,
      id: task.id,
      title: task.title,
      minutes: taskMinutes(task),
    })),
  ];
}

/**
 * Puts a habit (as a new planned session) or a task on `startTime`, keeping
 * its length; validated like any manual scheduling.
 */
export async function placeAction(context: LocalDataContext, input: PlaceActionInput): Promise<LocalTask> {
  if (Boolean(input.taskId) === Boolean(input.habitId)) {
    throw new InvalidLocalPlanningDataError('Exactly one of taskId or habitId must be provided');
  }
  const { planning } = context.repositories;
  let minutes: number;
  let targetVersion: ScheduleActionInput['targetVersion'] = 'NORMAL';
  if (input.taskId) {
    const task = await planning.getTask(input.taskId);
    if (!task) throw new LocalPlanningEntityNotFoundError('Task', input.taskId);
    minutes = taskMinutes(task);
  } else {
    const habit = await planning.getHabit(input.habitId!);
    if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', input.habitId!);
    ({ minutes, targetVersion } = habitPlacement(habit));
  }
  const end = minutesOfDay(input.startTime) + minutes;
  if (end > 24 * 60) throw new InvalidLocalPlanningDataError('The action would end after midnight');
  return scheduleAction(context, {
    ...(input.taskId ? { taskId: input.taskId } : { habitId: input.habitId }),
    date: input.date,
    startTime: input.startTime,
    endTime: timeOfDay(end),
    targetVersion,
  });
}

export type ProposalRequest = { habitId: string; date: string; horizonDays: number };

/**
 * Deterministic plan proposal for one habit. Nothing is written: the user
 * selects, edits or rejects slots and only `applyPlanProposal` mutates data.
 */
export async function createPlanProposal(
  context: LocalDataContext,
  request: ProposalRequest,
  reservedTasks: readonly LocalTask[] = [],
): Promise<PlanProposalDto> {
  assertDateOrder(request.date, null);
  const habit = await context.repositories.planning.getHabit(request.habitId);
  if (!habit || !habit.active) throw new LocalPlanningEntityNotFoundError('Habit', request.habitId);
  const horizonDays = planningHorizon(request.horizonDays);
  const loadedConstraints = await loadConstraints(context);
  const constraints = {
    ...loadedConstraints,
    tasks: [...loadedConstraints.tasks, ...reservedTasks],
  };
  const recovery = (await loadRecoveryStatus(context)).active;
  let duration = recovery ? minimumSlotMinutes(habit) : slotMinutes(habit);
  const to = addDays(request.date, horizonDays - 1);
  const entries = await context.repositories.tracking.listAllHabitEntries({ from: request.date, to });
  const existingDates = occurrenceDates(habit.id, request.date, to, constraints, entries);
  const targetSessions = recovery
    ? Math.min(requestedSessions(habit, request.date, horizonDays), 3)
    : requestedSessions(habit, request.date, horizonDays);
  const weekdays = pinnedWeekdays(habit);
  const needed = Math.max(0, targetSessions - existingDates.size);
  const now = context.clock();
  const currentDate = localDateOf(now, constraints.timezone);
  const currentMinute = minutesOfDay(localTimeOf(now, constraints.timezone));

  const availableSeeds = (slotDuration: number) =>
    carveSeeds(request.date, horizonDays, slotDuration, constraints).filter(
      (seed) =>
        !existingDates.has(seed.date) &&
        (!weekdays || weekdays.includes(isoDayOfWeek(seed.date))) &&
        (seed.date > currentDate || (seed.date === currentDate && seed.start >= currentMinute)),
    );

  let seeds = availableSeeds(duration);
  let minimumFallback = false;
  if (
    seeds.length === 0 &&
    !recovery &&
    habit.measurementType === 'TIME' &&
    habit.minimumTarget !== null &&
    habit.minimumTarget < duration
  ) {
    duration = habit.minimumTarget;
    seeds = availableSeeds(duration);
    minimumFallback = seeds.length > 0;
  }
  const candidates = selectCandidates(seeds, needed);
  const warnings: string[] = [];
  if (needed === 0) warnings.push(COVERED);
  else if (candidates.length === 0) warnings.push('No free slots fit the planning horizon');
  else if (candidates.length < needed) {
    warnings.push(`Only ${candidates.length} of ${needed} planned sessions fit the availability`);
  }
  if (minimumFallback) warnings.push('Minimum target proposed because the normal target does not fit');
  if (recovery) warnings.push('Recovery plan uses fewer actions and minimum targets');

  const proposal: PlanProposalDto = {
    id: createLocalId(),
    habitId: habit.id,
    habitTitle: habit.title,
    status: 'PENDING',
    candidates: candidates.map((candidate) => ({ id: createLocalId(), ...candidate })),
    explanation:
      `Planned ${candidates.length} session(s) for '${habit.title}' between ${request.date} and ` +
      `${to} from ${seeds.length} free slot(s)`,
    warnings,
  };
  proposalStates.set(proposal, {
    context,
    habitSnapshot: JSON.stringify(habit),
    timezone: constraints.timezone,
    from: request.date,
    to,
    targetSessions,
    status: 'PENDING',
    inFlight: false,
  });
  return proposal;
}

/** Builds non-overlapping proposals for several habits without persisting reservations. */
export async function createPlanProposals(
  context: LocalDataContext,
  request: { habitIds: readonly string[]; date: string; horizonDays: number },
): Promise<PlanProposalDto[]> {
  const proposals: PlanProposalDto[] = [];
  const reserved: LocalTask[] = [];
  const workspace = await requireWorkspace(context);
  for (const habitId of request.habitIds) {
    const habit = await context.repositories.planning.getHabit(habitId);
    if (habit && !needsTimeBlocks(habit)) continue;
    const proposal = await createPlanProposal(
      context,
      { habitId, date: request.date, horizonDays: request.horizonDays },
      reserved,
    );
    // A habit already done or planned in the period needs no proposal at all.
    if (proposal.candidates.length === 0 && proposal.warnings.includes(COVERED)) continue;
    proposals.push(proposal);
    for (const candidate of proposal.candidates) {
      reserved.push({
        id: `reserved-${candidate.id}`,
        habitId,
        scheduledStart: zonedDateTimeToUtc(candidate.date, candidate.startTime, workspace.timezone),
        scheduledEnd: zonedDateTimeToUtc(candidate.date, candidate.endTime, workspace.timezone),
        status: 'TODO',
      } as LocalTask);
    }
  }
  return proposals;
}

/**
 * Applies the user's confirmed (and possibly edited) slots. Every slot is
 * re-validated against current data, including the slots applied before it;
 * nothing is written unless all selected slots fit.
 */
export async function applyPlanProposal(
  context: LocalDataContext,
  proposal: PlanProposalDto,
  input: ApplyPlanProposalInput,
): Promise<LocalTask[]> {
  const state = proposalStates.get(proposal);
  if (input.proposalId !== proposal.id || proposal.status !== 'PENDING' || !state || state.status !== 'PENDING' || state.context !== context || state.inFlight) {
    throw new InvalidLocalPlanningDataError('Proposal is not pending');
  }
  state.inFlight = true;
  try {
    return await applyPendingPlanProposal(context, proposal, input, state);
  } finally {
    state.inFlight = false;
  }
}

async function applyPendingPlanProposal(
  context: LocalDataContext,
  proposal: PlanProposalDto,
  input: ApplyPlanProposalInput,
  state: PlanProposalState,
): Promise<LocalTask[]> {
  const slotIds = new Set(input.slotIds);
  if (slotIds.size === 0) throw new InvalidLocalPlanningDataError('Select at least one slot');
  const selected = proposal.candidates.filter((candidate) => slotIds.has(candidate.id));
  if (selected.length !== slotIds.size) {
    throw new InvalidLocalPlanningDataError('Unknown slot ids in accept request');
  }
  const overrides = new Map<string, ApplyPlanProposalInput['slotOverrides'][number]>();
  for (const override of input.slotOverrides) {
    if (!slotIds.has(override.slotId)) {
      throw new InvalidLocalPlanningDataError('Slot overrides must refer to selected slots');
    }
    if (overrides.has(override.slotId)) throw new InvalidLocalPlanningDataError('Duplicate slot override');
    overrides.set(override.slotId, override);
  }

  const { planning } = context.repositories;
  const habit = await planning.getHabit(proposal.habitId);
  if (!habit || !habit.active) throw new LocalPlanningEntityNotFoundError('Habit', proposal.habitId);
  if (JSON.stringify(habit) !== state.habitSnapshot) {
    throw new InvalidLocalPlanningDataError('The habit changed after this proposal was created. Request a new proposal.');
  }
  const constraints = await loadConstraints(context);
  if (constraints.timezone !== state.timezone) {
    throw new InvalidLocalPlanningDataError('The workspace timezone changed. Request a new proposal.');
  }
  const entries = await context.repositories.tracking.listAllHabitEntries({ from: state.from, to: state.to });
  const dates = occurrenceDates(habit.id, state.from, state.to, constraints, entries);
  if (selected.length > Math.max(0, state.targetSessions - dates.size)) {
    throw new InvalidLocalPlanningDataError('The requested recurrence is already covered. Request a new proposal.');
  }
  const now = context.clock();
  const today = localDateOf(now, constraints.timezone);
  const currentMinute = minutesOfDay(localTimeOf(now, constraints.timezone));
  const provisional: LocalTask[] = [];
  const planned = selected.map((slot) => {
    const override = overrides.get(slot.id);
    const date = override?.date ?? slot.date;
    assertDateOrder(date, null);
    const startTime = override?.startTime ?? slot.startTime.slice(0, 5);
    const endTime = override?.endTime ?? slot.endTime.slice(0, 5);
    if (minutesOfDay(endTime) - minutesOfDay(startTime) !== slot.durationMinutes) {
      throw new InvalidLocalPlanningDataError('Edited slot must preserve its proposed duration');
    }
    const withProvisional = { ...constraints, tasks: [...constraints.tasks, ...provisional] };
    if (!canPlace(date, startTime, endTime, withProvisional)) {
      throw new InvalidLocalPlanningDataError('Selected slot no longer fits availability or conflicts');
    }
    if (date < state.from || date > state.to || dates.has(date)) {
      throw new InvalidLocalPlanningDataError('Selected slot must be a distinct recurrence day inside the proposal horizon');
    }
    if (date < today || (date === today && minutesOfDay(startTime) < currentMinute)) {
      throw new InvalidLocalPlanningDataError('Selected slot is in the past. Request a new proposal.');
    }
    dates.add(date);
    const scheduledStart = zonedDateTimeToUtc(date, startTime, constraints.timezone);
    const scheduledEnd = zonedDateTimeToUtc(date, endTime, constraints.timezone);
    provisional.push({
      id: `provisional-${slot.id}`,
      scheduledStart,
      scheduledEnd,
      status: 'TODO',
    } as LocalTask);
    return { slot, scheduledStart, scheduledEnd };
  });

  const tasks = await planning.createTasks(
    planned.map(({ slot, scheduledStart, scheduledEnd }) => ({
        title: habit.title,
        goalId: habit.goalId,
        areaId: habit.areaId,
        habitId: habit.id,
        estimatedMinutes: slot.durationMinutes,
        minimumMinutes: taskMinimum(habit, slot.durationMinutes),
        priority: habit.priority,
        scheduledStart,
        scheduledEnd,
        scheduleSource: 'AI_PROPOSAL',
      })),
  );
  state.status = input.slotOverrides.length > 0 ? 'EDITED' : 'ACCEPTED';
  proposal.status = state.status;
  return tasks;
}

/** Explicit rejection changes only the unsaved proposal lifecycle. */
export function rejectPlanProposal(proposal: PlanProposalDto): string {
  const state = proposalStates.get(proposal);
  if (!state || state.inFlight || state.status !== 'PENDING' || proposal.status !== 'PENDING') {
    throw new InvalidLocalPlanningDataError('Proposal is not pending');
  }
  proposal.status = 'REJECTED';
  state.status = 'REJECTED';
  return proposal.id;
}
