import type { LocalClock, LocalIdFactory } from './id';
import type { TrackColorKey } from './track-colors';

export type LocalGoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type LocalPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type LocalAreaStatus = LocalGoalStatus;
export type LocalTaskType = 'DEEP_WORK' | 'LIGHT_WORK' | 'ROUTINE';
export type LocalTaskStatus =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'SKIPPED'
  | 'CANCELLED'
  | 'ARCHIVED';
export type LocalScheduleSource = 'MANUAL' | 'AI_PROPOSAL';
export type LocalMeasurementType = 'TIME' | 'COUNT' | 'BOOLEAN' | 'OPTIONAL_RESULT';
export type LocalFrequencyType = 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH';
export type LocalTargetUnit = 'MINUTES' | 'HOURS' | 'TASKS' | 'TIMES';
export type LocalAvailabilityKind = 'AVAILABLE' | 'PREFERRED' | 'AVOID';
export type LocalAvailabilitySource =
  | 'MANUAL'
  | 'NATURAL_LANGUAGE'
  | 'IMPORTED_CALENDAR'
  | 'DERIVED_FROM_BEHAVIOR';

type LocalRecord = {
  id: string;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
};

export type LocalGoal = LocalRecord & {
  title: string;
  description: string | null;
  status: LocalGoalStatus;
  priority: LocalPriority;
  color: TrackColorKey;
  startDate: string | null;
  targetDate: string | null;
};

/** Weekly streak norm starting from Monday `effectiveWeek` (YYYY-MM-DD); `null` disables the streak. */
export type LocalGoalStreakNorm = {
  goalId: string;
  effectiveWeek: string;
  weeklyNorm: number | null;
};

export type LocalGoalStreakNormEntry = {
  effectiveWeek: string;
  weeklyNorm: number | null;
};

export type LocalArea = LocalRecord & {
  goalId: string;
  title: string;
  description: string | null;
  weight: number;
  status: LocalAreaStatus;
};

export type LocalTask = LocalRecord & {
  /**
   * Track (goal) the task belongs to. Derived from `areaId` when only a legacy
   * area is given; the area is never shown as a separate level (spec §0.6).
   */
  goalId: string | null;
  areaId: string | null;
  habitId: string | null;
  title: string;
  description: string | null;
  taskType: LocalTaskType;
  estimatedMinutes: number | null;
  minimumMinutes: number | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  scheduleSource: LocalScheduleSource | null;
  status: LocalTaskStatus;
  priority: LocalPriority;
  skipReason: string | null;
  completedAt: string | null;
};

export type LocalHabit = LocalRecord & {
  goalId: string | null;
  areaId: string | null;
  title: string;
  description: string | null;
  measurementType: LocalMeasurementType;
  frequencyType: LocalFrequencyType;
  frequencyConfig: string | null;
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: LocalTargetUnit | null;
  preferredTimeWindows: string;
  avoidTimeWindows: string;
  priority: LocalPriority;
  active: boolean;
};

export type LocalAvailabilityRule = LocalRecord & {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  kind: LocalAvailabilityKind;
  source: LocalAvailabilitySource;
  active: boolean;
};

export type LocalFixedCommitment = LocalRecord & {
  title: string;
  date: string | null;
  dayOfWeek: number | null;
  startTime: string;
  endTime: string;
  source: LocalAvailabilitySource;
  recurring: boolean;
};

export type CreateLocalGoal = Pick<LocalGoal, 'title'> &
  Partial<Pick<LocalGoal, 'description' | 'priority' | 'color' | 'startDate' | 'targetDate'>>;
export type UpdateLocalGoal = Partial<
  Pick<
    LocalGoal,
    'title' | 'description' | 'status' | 'priority' | 'color' | 'startDate' | 'targetDate'
  >
>;

export type CreateLocalArea = Pick<LocalArea, 'goalId' | 'title'> &
  Partial<Pick<LocalArea, 'description' | 'weight'>>;
export type UpdateLocalArea = Partial<
  Pick<LocalArea, 'title' | 'description' | 'weight' | 'status'>
>;

export type CreateLocalTask = Pick<LocalTask, 'title'> &
  Partial<
    Pick<
      LocalTask,
      | 'goalId'
      | 'areaId'
      | 'habitId'
      | 'description'
      | 'taskType'
      | 'estimatedMinutes'
      | 'minimumMinutes'
      | 'scheduledStart'
      | 'scheduledEnd'
      | 'scheduleSource'
      | 'priority'
    >
  >;
export type UpdateLocalTask = Partial<
  Pick<
    LocalTask,
    | 'goalId'
    | 'areaId'
    | 'habitId'
    | 'title'
    | 'description'
    | 'taskType'
    | 'estimatedMinutes'
    | 'minimumMinutes'
    | 'scheduledStart'
    | 'scheduledEnd'
    | 'scheduleSource'
    | 'status'
    | 'priority'
    | 'skipReason'
    | 'completedAt'
  >
>;

export type CreateLocalHabit = Pick<LocalHabit, 'title' | 'measurementType' | 'frequencyType'> &
  Partial<
    Pick<
      LocalHabit,
      | 'goalId'
      | 'areaId'
      | 'description'
      | 'frequencyConfig'
      | 'normalTarget'
      | 'minimumTarget'
      | 'targetUnit'
      | 'preferredTimeWindows'
      | 'avoidTimeWindows'
      | 'priority'
    >
  >;
export type UpdateLocalHabit = Partial<
  Pick<
    LocalHabit,
    | 'goalId'
    | 'areaId'
    | 'title'
    | 'description'
    | 'measurementType'
    | 'frequencyType'
    | 'frequencyConfig'
    | 'normalTarget'
    | 'minimumTarget'
    | 'targetUnit'
    | 'preferredTimeWindows'
    | 'avoidTimeWindows'
    | 'priority'
    | 'active'
  >
>;

export type CreateLocalAvailabilityRule = Pick<
  LocalAvailabilityRule,
  'dayOfWeek' | 'startTime' | 'endTime' | 'kind'
> &
  Partial<Pick<LocalAvailabilityRule, 'source'>>;
export type UpdateLocalAvailabilityRule = Partial<
  Pick<
    LocalAvailabilityRule,
    'dayOfWeek' | 'startTime' | 'endTime' | 'kind' | 'source' | 'active'
  >
>;

export type CreateLocalFixedCommitment = Pick<
  LocalFixedCommitment,
  'title' | 'startTime' | 'endTime'
> &
  Partial<Pick<LocalFixedCommitment, 'date' | 'dayOfWeek' | 'source'>>;
export type CreateLocalAvailabilityBatch = {
  availabilityRules: readonly CreateLocalAvailabilityRule[];
  fixedCommitments: readonly CreateLocalFixedCommitment[];
};
export type CreatedLocalAvailabilityBatch = {
  availabilityRules: LocalAvailabilityRule[];
  fixedCommitments: LocalFixedCommitment[];
};
export type UpdateLocalFixedCommitment = Partial<
  Pick<
    LocalFixedCommitment,
    'title' | 'date' | 'dayOfWeek' | 'startTime' | 'endTime' | 'source'
  >
>;

export type LocalHabitRevisionSource =
  | 'USER_UI'
  | 'USER_NATURAL_LANGUAGE'
  | 'AI_PROPOSAL_CONFIRMED'
  | 'SYSTEM_MIGRATION';

/** Audit record of a habit edit; entries and sessions keep their own values. */
export type LocalHabitRevision = {
  id: string;
  workspaceId: string;
  habitId: string;
  version: number;
  changedFields: string[];
  previousValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  source: LocalHabitRevisionSource;
  createdAt: string;
};

export const REVISED_HABIT_FIELDS = [
  'goalId',
  'areaId',
  'title',
  'description',
  'measurementType',
  'frequencyType',
  'frequencyConfig',
  'normalTarget',
  'minimumTarget',
  'targetUnit',
  'preferredTimeWindows',
  'avoidTimeWindows',
  'priority',
  'active',
] as const satisfies readonly (keyof LocalHabit)[];

/** Field-level diff between two versions of a habit (empty when nothing changed). */
export function diffHabit(
  before: LocalHabit,
  after: LocalHabit,
): Pick<LocalHabitRevision, 'changedFields' | 'previousValues' | 'newValues'> {
  const changedFields: string[] = [];
  const previousValues: Record<string, unknown> = {};
  const newValues: Record<string, unknown> = {};
  for (const field of REVISED_HABIT_FIELDS) {
    if (before[field] === after[field]) continue;
    changedFields.push(field);
    previousValues[field] = before[field];
    newValues[field] = after[field];
  }
  return { changedFields, previousValues, newValues };
}

export type LocalTaskFilter = {
  goalId?: string | null;
  areaId?: string | null;
  habitId?: string | null;
  status?: LocalTaskStatus;
};

export type LocalHabitFilter = {
  goalId?: string | null;
  areaId?: string | null;
  active?: boolean;
};

export interface LocalPlanningRepository {
  listGoals(status?: LocalGoalStatus): Promise<LocalGoal[]>;
  getGoal(id: string): Promise<LocalGoal | null>;
  createGoal(input: CreateLocalGoal): Promise<LocalGoal>;
  updateGoal(id: string, input: UpdateLocalGoal): Promise<LocalGoal>;
  listGoalStreakNorms(goalId?: string): Promise<LocalGoalStreakNorm[]>;
  setGoalStreakNorm(
    goalId: string,
    effectiveWeek: string,
    weeklyNorm: number | null,
  ): Promise<LocalGoalStreakNorm>;
  /** Atomically replaces norm entries for `goalId` at or after Monday `fromWeek`. */
  replaceGoalStreakNormsFrom(
    goalId: string,
    fromWeek: string,
    entries: readonly LocalGoalStreakNormEntry[],
  ): Promise<LocalGoalStreakNorm[]>;

  listAreas(goalId?: string): Promise<LocalArea[]>;
  getArea(id: string): Promise<LocalArea | null>;
  createArea(input: CreateLocalArea): Promise<LocalArea>;
  updateArea(id: string, input: UpdateLocalArea): Promise<LocalArea>;

  listTasks(filter?: LocalTaskFilter): Promise<LocalTask[]>;
  getTask(id: string): Promise<LocalTask | null>;
  createTask(input: CreateLocalTask): Promise<LocalTask>;
  /** Validates the complete input before atomically persisting any task. */
  createTasks(inputs: readonly CreateLocalTask[]): Promise<LocalTask[]>;
  updateTask(id: string, input: UpdateLocalTask): Promise<LocalTask>;

  listHabits(filter?: LocalHabitFilter): Promise<LocalHabit[]>;
  getHabit(id: string): Promise<LocalHabit | null>;
  createHabit(input: CreateLocalHabit): Promise<LocalHabit>;
  /** Applies an edit and records a revision when any field actually changed. */
  updateHabit(
    id: string,
    input: UpdateLocalHabit,
    source?: LocalHabitRevisionSource,
  ): Promise<LocalHabit>;
  listHabitRevisions(habitId: string): Promise<LocalHabitRevision[]>;

  listAvailabilityRules(active?: boolean): Promise<LocalAvailabilityRule[]>;
  createAvailabilityRule(input: CreateLocalAvailabilityRule): Promise<LocalAvailabilityRule>;
  /** Atomically persists a parsed availability proposal after validating every entry. */
  createAvailabilityBatch(
    input: CreateLocalAvailabilityBatch,
  ): Promise<CreatedLocalAvailabilityBatch>;
  updateAvailabilityRule(
    id: string,
    input: UpdateLocalAvailabilityRule,
  ): Promise<LocalAvailabilityRule>;

  listFixedCommitments(): Promise<LocalFixedCommitment[]>;
  createFixedCommitment(input: CreateLocalFixedCommitment): Promise<LocalFixedCommitment>;
  updateFixedCommitment(
    id: string,
    input: UpdateLocalFixedCommitment,
  ): Promise<LocalFixedCommitment>;
  deleteFixedCommitment(id: string): Promise<void>;
}

export type LocalPlanningRepositoryDependencies = {
  idFactory?: LocalIdFactory;
  clock?: LocalClock;
};

export class LocalPlanningEntityNotFoundError extends Error {
  readonly code = 'local_entity_not_found';

  constructor(entity: string, id: string) {
    super(`${entity} ${id} was not found in the local workspace.`);
    this.name = 'LocalPlanningEntityNotFoundError';
  }
}

export class InvalidLocalPlanningDataError extends Error {
  readonly code = 'validation_failed';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidLocalPlanningDataError';
  }
}

/** The track of a task or habit: an explicit track first, else its legacy area's, else its habit's. */
export function resolveTaskGoalId(
  goal: Pick<LocalGoal, 'id'> | null,
  area: Pick<LocalArea, 'goalId'> | null,
  habit?: Pick<LocalHabit, 'goalId'> | null,
): string | null {
  if (goal && area && area.goalId !== goal.id) {
    throw new InvalidLocalPlanningDataError('Task area must belong to its track.');
  }
  return goal?.id ?? area?.goalId ?? habit?.goalId ?? null;
}

/**
 * Which track an updated task should keep. An explicit track wins and drops a
 * hidden legacy area of another track; moving to another legacy area without
 * an explicit track re-derives the track from that area.
 */
export function taskLinkUpdate(
  current: Pick<LocalTask, 'areaId'>,
  updated: Pick<LocalTask, 'goalId' | 'areaId'>,
  input: UpdateLocalTask,
): { goalId: string | null; dropAreaOfOtherGoal: boolean } {
  const explicitGoal = input.goalId !== undefined;
  const movedToOtherArea =
    input.areaId !== undefined && updated.areaId !== null && updated.areaId !== current.areaId;
  return {
    goalId: !explicitGoal && movedToOtherArea ? null : updated.goalId,
    dropAreaOfOtherGoal: explicitGoal && input.areaId === undefined,
  };
}

