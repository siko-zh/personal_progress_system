import type { LocalAvailabilityRule, LocalFixedCommitment, LocalHabit, LocalTask } from './planning';
import {
  addDays,
  daysBetween,
  isoDayOfWeek,
  localDateOf,
  localTimeOf,
  minutesOfDay,
  startOfLocalDay,
  timeOfDay,
} from './time';

/**
 * Deterministic calendar arithmetic (spec §46.8–46.10, §50.1): availability,
 * fixed commitments, scheduled work, conflicts and candidate slots. AI never
 * computes any of this; it only selects among locally validated options.
 */

/** Minutes since local midnight; 1440 marks the end of the day. */
type Interval = { start: number; end: number };

export type PlanningWindow = {
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  preferred: boolean;
};

export type PlanningConstraints = {
  timezone: string;
  rules: readonly LocalAvailabilityRule[];
  commitments: readonly LocalFixedCommitment[];
  /** Tasks that may occupy time; unscheduled ones are ignored. */
  tasks: readonly LocalTask[];
};

const DEFAULT_TASK_MINUTES = 60;
const END_OF_DAY = 24 * 60;

export function occupiesCalendar(task: LocalTask): boolean {
  return (
    task.scheduledStart !== null &&
    task.status !== 'ARCHIVED' &&
    task.status !== 'CANCELLED' &&
    task.status !== 'SKIPPED'
  );
}

export function taskScheduledEnd(task: LocalTask): string {
  if (task.scheduledEnd) return task.scheduledEnd;
  const minutes = task.estimatedMinutes ?? DEFAULT_TASK_MINUTES;
  return new Date(Date.parse(task.scheduledStart!) + minutes * 60_000).toISOString();
}

export function commitmentApplies(commitment: LocalFixedCommitment, date: string): boolean {
  return commitment.date !== null
    ? commitment.date === date
    : commitment.dayOfWeek === isoDayOfWeek(date);
}

function interval(startTime: string, endTime: string): Interval {
  return { start: minutesOfDay(startTime), end: minutesOfDay(endTime) };
}

function subtract(base: Interval, blocker: Interval): Interval[] {
  if (blocker.start >= base.end || base.start >= blocker.end) return [base];
  const result: Interval[] = [];
  if (base.start < blocker.start) result.push({ start: base.start, end: blocker.start });
  if (blocker.end < base.end) result.push({ start: blocker.end, end: base.end });
  return result;
}

function merge(intervals: readonly Interval[]): Interval[] {
  const merged: Interval[] = [];
  for (const current of [...intervals].sort((left, right) => left.start - right.start)) {
    const last = merged.at(-1);
    if (!last || current.start > last.end) merged.push({ ...current });
    else if (current.end > last.end) last.end = current.end;
  }
  return merged;
}

/** A task's occupied local interval on `date`, clipped to that day. */
function taskInterval(task: LocalTask, date: string, timezone: string): Interval | null {
  const dayStart = Date.parse(startOfLocalDay(date, timezone));
  const dayEnd = Date.parse(startOfLocalDay(addDays(date, 1), timezone));
  const start = Math.max(Date.parse(task.scheduledStart!), dayStart);
  const end = Math.min(Date.parse(taskScheduledEnd(task)), dayEnd);
  if (end <= start) return null;
  const startMinute = start === dayStart ? 0 : minutesOfDay(localTimeOf(start, timezone));
  let endMinute = end === dayEnd ? END_OF_DAY : minutesOfDay(localTimeOf(end, timezone));
  // Across a fall-back DST repeated hour (e.g. 01:45 EDT -> 01:15 EST), wall-clock minutes can wrap backward.
  if (endMinute <= startMinute) {
    endMinute = Math.min(END_OF_DAY, startMinute + Math.max(1, Math.round((end - start) / 60_000)));
  }
  return { start: startMinute, end: endMinute };
}

/**
 * Usable windows = AVAILABLE − AVOID − FIXED − scheduled tasks. PREFERRED is
 * deliberately only a scoring overlay: it must never create availability on
 * its own (spec §46.5).
 */
export function freeWindows(
  date: string,
  constraints: PlanningConstraints,
  excludedTaskId: string | null = null,
): PlanningWindow[] {
  const weekday = isoDayOfWeek(date);
  const rules = constraints.rules.filter((rule) => rule.active && rule.dayOfWeek === weekday);
  const available = rules
    .filter((rule) => rule.kind === 'AVAILABLE')
    .map((rule) => interval(rule.startTime, rule.endTime));
  const preferred = rules
    .filter((rule) => rule.kind === 'PREFERRED')
    .map((rule) => interval(rule.startTime, rule.endTime));
  const blockers: Interval[] = [
    ...rules.filter((rule) => rule.kind === 'AVOID').map((rule) => interval(rule.startTime, rule.endTime)),
    ...constraints.commitments
      .filter((commitment) => commitmentApplies(commitment, date))
      .map((commitment) => interval(commitment.startTime, commitment.endTime)),
  ];
  for (const task of constraints.tasks) {
    if (!occupiesCalendar(task) || task.id === excludedTaskId) continue;
    const occupied = taskInterval(task, date, constraints.timezone);
    if (occupied) blockers.push(occupied);
  }

  let free = merge(available);
  for (const blocker of blockers) free = free.flatMap((part) => subtract(part, blocker));
  free = merge(free);

  const windows: PlanningWindow[] = [];
  for (const part of free) {
    const boundaries = new Set([part.start, part.end]);
    for (const preference of preferred) {
      if (preference.start > part.start && preference.start < part.end) boundaries.add(preference.start);
      if (preference.end > part.start && preference.end < part.end) boundaries.add(preference.end);
    }
    const sorted = [...boundaries].sort((left, right) => left - right);
    for (let index = 0; index < sorted.length - 1; index += 1) {
      const start = sorted[index];
      const end = sorted[index + 1];
      windows.push({
        date,
        startTime: timeOfDay(start),
        endTime: timeOfDay(end),
        durationMinutes: end - start,
        preferred: preferred.some((window) => window.start <= start && window.end >= end),
      });
    }
  }
  return windows.sort((left, right) => left.startTime.localeCompare(right.startTime));
}

/** True when [startTime, endTime) on `date` fits inside one usable window. */
export function canPlace(
  date: string,
  startTime: string,
  endTime: string,
  constraints: PlanningConstraints,
  excludedTaskId: string | null = null,
): boolean {
  const start = minutesOfDay(startTime);
  const end = minutesOfDay(endTime);
  if (end <= start) return false;
  const usable = merge(
    freeWindows(date, constraints, excludedTaskId).map((window) => interval(window.startTime, window.endTime)),
  );
  return usable.some(
    (window) => start >= window.start && end <= window.end,
  );
}

export type ManualPlacement = {
  /** False when the time overlaps a fixed commitment or another planned action. */
  fits: boolean;
  /** True when the time lies outside the marked free time (allowed, only noted). */
  outsideFreeTime: boolean;
};

/**
 * A time the user picks themselves (owner decision 2026-10-16): it must not
 * overlap fixed commitments or other planned actions, but it may lie outside
 * the marked free time. Generated proposals keep the stricter `canPlace`.
 */
export function checkManualPlacement(
  date: string,
  startTime: string,
  endTime: string,
  constraints: PlanningConstraints,
  excludedTaskId: string | null = null,
): ManualPlacement {
  const placed = interval(startTime, endTime);
  if (placed.end <= placed.start) return { fits: false, outsideFreeTime: false };
  const taken: Interval[] = constraints.commitments
    .filter((commitment) => commitmentApplies(commitment, date))
    .map((commitment) => interval(commitment.startTime, commitment.endTime));
  for (const task of constraints.tasks) {
    if (!occupiesCalendar(task) || task.id === excludedTaskId) continue;
    const occupied = taskInterval(task, date, constraints.timezone);
    if (occupied) taken.push(occupied);
  }
  const overlaps = taken.some((busy) => busy.start < placed.end && placed.start < busy.end);
  const freeTimeOnly = { ...constraints, commitments: [], tasks: [] };
  return {
    fits: !overlaps,
    outsideFreeTime: !canPlace(date, startTime, endTime, freeTimeOnly),
  };
}

/**
 * The earliest `durationMinutes` slot on `date` that starts at or after
 * `notBefore` (minutes since midnight) and fits one usable window.
 */
export function earliestSlot(
  date: string,
  durationMinutes: number,
  constraints: PlanningConstraints,
  excludedTaskId: string | null = null,
  notBefore = 0,
): { startTime: string; endTime: string } | null {
  if (durationMinutes <= 0) return null;
  const usable = merge(
    freeWindows(date, constraints, excludedTaskId).map((window) => interval(window.startTime, window.endTime)),
  );
  for (const window of usable) {
    const start = Math.max(window.start, notBefore);
    if (start + durationMinutes <= window.end) {
      return { startTime: timeOfDay(start), endTime: timeOfDay(start + durationMinutes) };
    }
  }
  return null;
}

export function scheduledOnDate(task: LocalTask, date: string, timezone: string): boolean {
  return occupiesCalendar(task) && localDateOf(task.scheduledStart!, timezone) === date;
}

/** The local date, start and end (24:00 when it runs past midnight) of a scheduled task. */
function localPlacement(task: LocalTask, timezone: string): { date: string; startTime: string; endTime: string } {
  const date = localDateOf(task.scheduledStart!, timezone);
  const end = taskScheduledEnd(task);
  return {
    date,
    startTime: localTimeOf(task.scheduledStart!, timezone),
    endTime: localDateOf(end, timezone) === date ? localTimeOf(end, timezone) : '24:00',
  };
}

/** A scheduled task that overlaps fixed time or another plan. Outside free time is not a conflict. */
export function hasConflict(task: LocalTask, constraints: PlanningConstraints): boolean {
  const { date, startTime, endTime } = localPlacement(task, constraints.timezone);
  return !checkManualPlacement(date, startTime, endTime, constraints, task.id).fits;
}

/** A scheduled task placed outside the marked free time. */
export function isOutsideFreeTime(task: LocalTask, constraints: PlanningConstraints): boolean {
  const { date, startTime, endTime } = localPlacement(task, constraints.timezone);
  return checkManualPlacement(date, startTime, endTime, constraints, task.id).outsideFreeTime;
}

// ---------------------------------------------------------------------------
// Candidate slots (spec §46.9): carve free windows, score only on explainable
// dimensions (preference fit and spacing), keep the best per needed session.
// ---------------------------------------------------------------------------

export const PROPOSAL_RULES = Object.freeze({
  horizonDays: 7,
  defaultSlotMinutes: 30,
  defaultWeeklyTimes: 3,
  recoveryMaxSessions: 3,
  preferenceWeight: 0.6,
  spacingWeight: 0.4,
});

export type CandidateSlot = {
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  preferenceFit: number;
  spacingQuality: number;
  reasons: string[];
};

type Seed = { date: string; start: number; end: number; preferred: boolean };

export function slotMinutes(habit: LocalHabit): number {
  return habit.measurementType === 'TIME' && habit.normalTarget !== null
    ? habit.normalTarget
    : PROPOSAL_RULES.defaultSlotMinutes;
}

export function minimumSlotMinutes(habit: LocalHabit): number {
  return habit.measurementType === 'TIME' && habit.minimumTarget !== null
    ? habit.minimumTarget
    : Math.min(PROPOSAL_RULES.defaultSlotMinutes, slotMinutes(habit));
}

function timesFromConfig(config: string | null, fallback: number): number {
  if (!config) return fallback;
  try {
    const parsed = JSON.parse(config) as { times?: unknown };
    return typeof parsed.times === 'number' && Number.isInteger(parsed.times) && parsed.times > 0
      ? parsed.times
      : fallback;
  } catch {
    return fallback;
  }
}

/** Sessions a habit asks for within a 7-day horizon, from its frequency. */
export function sessionsNeeded(habit: LocalHabit): number {
  switch (habit.frequencyType) {
    case 'DAILY':
      return PROPOSAL_RULES.horizonDays;
    case 'WEEKLY':
      return 1;
    case 'TIMES_PER_WEEK':
      return timesFromConfig(habit.frequencyConfig, PROPOSAL_RULES.defaultWeeklyTimes);
    default:
      return Math.max(1, Math.floor(timesFromConfig(habit.frequencyConfig, 4) / 4));
  }
}

export function carveSeeds(
  from: string,
  horizonDays: number,
  duration: number,
  constraints: PlanningConstraints,
): Seed[] {
  const seeds: Seed[] = [];
  for (let offset = 0; offset < horizonDays; offset += 1) {
    const date = addDays(from, offset);
    const windows = freeWindows(date, constraints);
    const usable = merge(windows.map((window) => interval(window.startTime, window.endTime)));
    const starts = new Set<number>();
    // Preserve preferred starting points without turning preference boundaries
    // into hard constraints. A longer session may span adjacent soft segments.
    for (const window of windows) {
      const start = minutesOfDay(window.startTime);
      const available = usable.find((part) => part.start <= start && start < part.end)!;
      for (let cursor = start; cursor + duration <= available.end; cursor += duration) starts.add(cursor);
    }
    for (const start of [...starts].sort((left, right) => left - right)) {
      const end = start + duration;
      const preferredMinutes = windows
        .filter((window) => window.preferred)
        .reduce((sum, window) => sum + Math.max(0, Math.min(end, minutesOfDay(window.endTime)) - Math.max(start, minutesOfDay(window.startTime))), 0);
      seeds.push({ date, start, end, preferred: preferredMinutes === duration });
    }
  }
  return seeds;
}

function spacingQuality(seed: Seed, picked: readonly Seed[]): number {
  if (picked.length === 0) return 1;
  const gap = Math.min(...picked.map((other) => Math.abs(daysBetween(seed.date, other.date))));
  if (gap >= 2) return 1;
  return gap === 1 ? 0.7 : 0.3;
}

function earlier(left: Seed, right: Seed): boolean {
  return left.date === right.date ? left.start < right.start : left.date < right.date;
}

/** Greedy pick of the best-scored seeds, returned in calendar order. */
export function selectCandidates(seeds: readonly Seed[], needed: number): CandidateSlot[] {
  const remaining = [...seeds];
  const picked: Seed[] = [];
  const candidates: CandidateSlot[] = [];
  while (remaining.length > 0 && picked.length < needed) {
    let bestIndex = -1;
    let bestScore = Number.NEGATIVE_INFINITY;
    let bestPreference = 0;
    let bestSpacing = 0;
    remaining.forEach((seed, index) => {
      const preference = seed.preferred ? 1 : 0.5;
      const spacing = spacingQuality(seed, picked);
      const total = PROPOSAL_RULES.preferenceWeight * preference + PROPOSAL_RULES.spacingWeight * spacing;
      if (
        bestIndex < 0 ||
        total > bestScore ||
        (total === bestScore && earlier(seed, remaining[bestIndex]))
      ) {
        bestIndex = index;
        bestScore = total;
        bestPreference = preference;
        bestSpacing = spacing;
      }
    });
    const [best] = remaining.splice(bestIndex, 1);
    // Recurrence means separate days in the MVP planner. Once a day is picked,
    // adjacent free slots on that same day must not satisfy another occurrence.
    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      if (remaining[index].date === best.date) remaining.splice(index, 1);
    }
    picked.push(best);
    const reasons = ['Fits the available time without conflicts'];
    if (bestPreference >= 1) reasons.push('Inside the preferred window');
    if (picked.length > 1 && bestSpacing >= 1) reasons.push('Well spaced from the other sessions');
    candidates.push({
      date: best.date,
      startTime: timeOfDay(best.start),
      endTime: timeOfDay(best.end),
      durationMinutes: best.end - best.start,
      preferenceFit: bestPreference,
      spacingQuality: bestSpacing,
      reasons,
    });
  }
  return candidates.sort((left, right) =>
    left.date === right.date ? left.startTime.localeCompare(right.startTime) : left.date.localeCompare(right.date),
  );
}
