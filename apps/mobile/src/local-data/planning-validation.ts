import {
  InvalidLocalPlanningDataError,
  type CreateLocalAvailabilityRule,
  type CreateLocalFixedCommitment,
  type CreateLocalHabit,
  type CreateLocalTask,
  type LocalAvailabilityRule,
  type LocalFixedCommitment,
  type LocalGoalStreakNormEntry,
  type LocalHabit,
  type LocalTask,
} from './planning';
import { isoDayOfWeek } from './time';
import { isTrackColorKey, pickDefaultTrackColor, type TrackColorKey } from './track-colors';

export function mergeDefined<T extends object>(current: T, patch: Partial<T>): T {
  const merged = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) Object.assign(merged, { [key]: value });
  }
  return merged;
}

/**
 * Keeps completion and skip metadata consistent with the task status: only
 * COMPLETED tasks carry `completedAt`, only SKIPPED tasks carry `skipReason`.
 */
export function applyTaskStatusSemantics(
  current: LocalTask,
  updated: LocalTask,
  input: { status?: LocalTask['status']; completedAt?: string | null },
  now: string,
): void {
  if (updated.status === 'COMPLETED') {
    if (input.completedAt === undefined && current.status !== 'COMPLETED') {
      updated.completedAt = now;
    }
  } else {
    updated.completedAt = null;
  }
  if (updated.status !== 'SKIPPED') updated.skipReason = null;
  if (updated.skipReason !== null && !TASK_SKIP_REASONS.has(updated.skipReason)) {
    throw new InvalidLocalPlanningDataError('Skip reason is not supported.');
  }
}

const TASK_SKIP_REASONS = new Set([
  'NO_TIME',
  'TIRED',
  'TOO_HARD',
  'DID_NOT_KNOW_WHAT_TO_DO',
  'FORGOT',
  'LOW_MOTIVATION',
  'OTHER',
]);

export function requireTitle(title: string): string {
  const normalized = title.trim();
  if (!normalized || normalized.length > 255) {
    throw new InvalidLocalPlanningDataError('Title must contain 1 to 255 characters.');
  }
  return normalized;
}

export function assertDateOrder(start: string | null, end: string | null): void {
  const isLocalDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
  };
  if ((start && !isLocalDate(start)) || (end && !isLocalDate(end))) {
    throw new InvalidLocalPlanningDataError('Dates must use a valid YYYY-MM-DD value.');
  }
  if (start && end && end < start) {
    throw new InvalidLocalPlanningDataError('End date must not be before start date.');
  }
}

export function assertTaskDurations(
  task: Pick<LocalTask | CreateLocalTask, 'estimatedMinutes' | 'minimumMinutes'>,
): void {
  const estimated = task.estimatedMinutes ?? null;
  const minimum = task.minimumMinutes ?? null;
  if (estimated !== null && (!Number.isInteger(estimated) || estimated <= 0)) {
    throw new InvalidLocalPlanningDataError('Estimated minutes must be a positive integer.');
  }
  if (minimum !== null && (!Number.isInteger(minimum) || minimum <= 0)) {
    throw new InvalidLocalPlanningDataError('Minimum minutes must be a positive integer.');
  }
  if (estimated !== null && minimum !== null && minimum > estimated) {
    throw new InvalidLocalPlanningDataError(
      'Minimum minutes must not exceed estimated minutes.',
    );
  }
}

export function assertScheduleOrder(start: string | null, end: string | null): void {
  if ((start === null) !== (end === null)) {
    throw new InvalidLocalPlanningDataError(
      'Scheduled start and end must either both be set or both be empty.',
    );
  }
  if (start && end) {
    const startTimestamp = Date.parse(start);
    const endTimestamp = Date.parse(end);
    if (
      !Number.isFinite(startTimestamp) ||
      !Number.isFinite(endTimestamp) ||
      endTimestamp <= startTimestamp
    ) {
      throw new InvalidLocalPlanningDataError(
        'Scheduled values must be valid timestamps with end after start.',
      );
    }
  }
}

export function assertHabitTargets(
  habit: Pick<LocalHabit | CreateLocalHabit, 'normalTarget' | 'minimumTarget'>,
): void {
  const normal = habit.normalTarget ?? null;
  const minimum = habit.minimumTarget ?? null;
  if (normal !== null && (!Number.isInteger(normal) || normal <= 0)) {
    throw new InvalidLocalPlanningDataError('Normal target must be a positive integer.');
  }
  if (minimum !== null && (!Number.isInteger(minimum) || minimum <= 0)) {
    throw new InvalidLocalPlanningDataError('Minimum target must be a positive integer.');
  }
  if (normal !== null && minimum !== null && minimum > normal) {
    throw new InvalidLocalPlanningDataError('Minimum target must not exceed normal target.');
  }
}

function assertDayOfWeek(dayOfWeek: number): void {
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
    throw new InvalidLocalPlanningDataError('Day of week must be between 1 and 7.');
  }
}

function assertTimeRange(startTime: string, endTime: string): void {
  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
  if (!timePattern.test(startTime) || !timePattern.test(endTime) || endTime <= startTime) {
    throw new InvalidLocalPlanningDataError('End time must be after start time.');
  }
}

export function assertAvailabilityRule(
  rule: Pick<
    LocalAvailabilityRule | CreateLocalAvailabilityRule,
    'dayOfWeek' | 'startTime' | 'endTime'
  >,
): void {
  assertDayOfWeek(rule.dayOfWeek);
  assertTimeRange(rule.startTime, rule.endTime);
}

export function assertFixedCommitment(
  commitment: Pick<
    LocalFixedCommitment | CreateLocalFixedCommitment,
    'date' | 'dayOfWeek' | 'startTime' | 'endTime'
  >,
): void {
  const hasDate = commitment.date != null;
  const hasDay = commitment.dayOfWeek != null;
  if (hasDate === hasDay) {
    throw new InvalidLocalPlanningDataError(
      'A fixed commitment must have either a date or a recurring day.',
    );
  }
  if (commitment.date != null) assertDateOrder(commitment.date, null);
  if (commitment.dayOfWeek != null) assertDayOfWeek(commitment.dayOfWeek);
  assertTimeRange(commitment.startTime, commitment.endTime);
}

/** Validates an explicit colour, or picks the first palette key no active track uses. */
export function resolveGoalColor(
  color: string | undefined,
  activeColors: readonly string[],
): TrackColorKey {
  if (color === undefined) return pickDefaultTrackColor(activeColors);
  if (!isTrackColorKey(color)) {
    throw new InvalidLocalPlanningDataError('Track color is not supported.');
  }
  return color;
}

export function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function assertEffectiveWeek(effectiveWeek: string): void {
  if (!isValidLocalDate(effectiveWeek) || isoDayOfWeek(effectiveWeek) !== 1) {
    throw new InvalidLocalPlanningDataError(
      'Effective week must be a valid Monday date (YYYY-MM-DD).',
    );
  }
}

export function assertWeeklyNorm(weeklyNorm: number | null): void {
  if (weeklyNorm !== null && (!Number.isInteger(weeklyNorm) || weeklyNorm < 1 || weeklyNorm > 7)) {
    throw new InvalidLocalPlanningDataError(
      'Weekly streak norm must be null or an integer between 1 and 7.',
    );
  }
}

export function assertGoalStreakNorm(entry: LocalGoalStreakNormEntry): void {
  assertEffectiveWeek(entry.effectiveWeek);
  assertWeeklyNorm(entry.weeklyNorm);
}

export function assertGoalStreakNormBatch(
  fromWeek: string,
  entries: readonly LocalGoalStreakNormEntry[],
): void {
  assertEffectiveWeek(fromWeek);
  const seen = new Set<string>();
  for (const entry of entries) {
    assertGoalStreakNorm(entry);
    if (entry.effectiveWeek < fromWeek) {
      throw new InvalidLocalPlanningDataError(
        'Streak norm entries must not precede the replacement week.',
      );
    }
    if (seen.has(entry.effectiveWeek)) {
      throw new InvalidLocalPlanningDataError(
        'Streak norm entries must use distinct effective weeks.',
      );
    }
    seen.add(entry.effectiveWeek);
  }
}
