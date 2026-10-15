import type { LocalHabit } from './planning';
import {
  InvalidLocalTrackingDataError,
  LocalSessionNotActiveError,
  type LocalHabitEntry,
  type LocalHabitEntryStatus,
  type LocalSkipReason,
  type LocalTodayProvider,
  type LocalWorkSession,
  type UpsertLocalHabitEntry,
} from './tracking';
import { localTimeOf, startOfLocalDay, zonedDateTimeToUtc } from './time';

const MAX_ELAPSED_SECONDS = 2_147_483_647;

function requireIntegerInRange(
  value: number | null,
  field: string,
  minimum: number,
  maximum: number,
): void {
  if (value === null) return;
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new InvalidLocalTrackingDataError(
      `${field} must be an integer between ${minimum} and ${maximum}.`,
    );
  }
}

export function normalizedSessionTitle(title: string | null | undefined): string | null {
  if (title == null || !title.trim()) return null;
  const normalized = title.trim();
  if (normalized.length > 255) {
    throw new InvalidLocalTrackingDataError('Session title must not exceed 255 characters.');
  }
  return normalized;
}

export function assertSessionConfiguration(
  session: Pick<
    LocalWorkSession,
    | 'plannedMinutes'
    | 'focusMinutes'
    | 'shortBreakMinutes'
    | 'longBreakMinutes'
    | 'cyclesBeforeLongBreak'
  >,
): void {
  requireIntegerInRange(session.plannedMinutes, 'Planned minutes', 1, 1440);
  requireIntegerInRange(session.focusMinutes, 'Focus minutes', 1, 180);
  requireIntegerInRange(session.shortBreakMinutes, 'Short break minutes', 1, 60);
  requireIntegerInRange(session.longBreakMinutes, 'Long break minutes', 1, 180);
  requireIntegerInRange(session.cyclesBeforeLongBreak, 'Cycles before long break', 1, 12);
}

export function assertValidTimestamp(value: string, field: string): number {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw new InvalidLocalTrackingDataError(`${field} must be a valid timestamp.`);
  }
  return timestamp;
}

function requireRunning(session: LocalWorkSession): void {
  if (session.status !== 'RUNNING') throw new LocalSessionNotActiveError(session.id);
}

function addElapsed(current: number, increment: number): number {
  const result = current + increment;
  if (!Number.isSafeInteger(result) || result > MAX_ELAPSED_SECONDS) {
    throw new InvalidLocalTrackingDataError('Session elapsed time is too large.');
  }
  return result;
}

function captureRunningSegment(session: LocalWorkSession, at: string): void {
  const started = assertValidTimestamp(session.phaseStartedAt, 'Phase start');
  const ended = assertValidTimestamp(at, 'Session state time');
  if (ended < started) {
    throw new InvalidLocalTrackingDataError('Session state time cannot move backwards.');
  }
  const seconds = Math.min(MAX_ELAPSED_SECONDS, Math.max(0, Math.floor((ended - started) / 1000)));
  session.phaseElapsedSeconds = addElapsed(session.phaseElapsedSeconds, seconds);
  if (session.currentPhase === 'FOCUS') {
    session.focusedSeconds = addElapsed(session.focusedSeconds, seconds);
  }
  session.phaseStartedAt = at;
}

export function pauseLocalSession(session: LocalWorkSession, at: string): LocalWorkSession {
  requireRunning(session);
  if (session.pausedAt !== null) {
    throw new InvalidLocalTrackingDataError('Session is already paused.');
  }
  const updated = { ...session };
  captureRunningSegment(updated, at);
  updated.pausedAt = at;
  updated.updatedAt = at;
  return updated;
}

export function resumeLocalSession(session: LocalWorkSession, at: string): LocalWorkSession {
  requireRunning(session);
  if (session.pausedAt === null) {
    throw new InvalidLocalTrackingDataError('Session is not paused.');
  }
  if (assertValidTimestamp(at, 'Resume time') < assertValidTimestamp(session.pausedAt, 'Pause time')) {
    throw new InvalidLocalTrackingDataError('Session state time cannot move backwards.');
  }
  return { ...session, pausedAt: null, phaseStartedAt: at, updatedAt: at };
}

export function advanceLocalSessionPhase(
  session: LocalWorkSession,
  at: string,
): LocalWorkSession {
  requireRunning(session);
  if (session.focusMode !== 'POMODORO') {
    throw new InvalidLocalTrackingDataError(
      'Only Pomodoro sessions have work and break phases.',
    );
  }
  if (session.pausedAt !== null) {
    throw new InvalidLocalTrackingDataError('Resume the session before changing phase.');
  }

  const updated = { ...session };
  captureRunningSegment(updated, at);
  if (updated.currentPhase === 'FOCUS') {
    updated.completedFocusCycles += 1;
    updated.currentPhase =
      updated.completedFocusCycles % updated.cyclesBeforeLongBreak === 0
        ? 'LONG_BREAK'
        : 'SHORT_BREAK';
  } else {
    updated.currentPhase = 'FOCUS';
  }
  updated.phaseElapsedSeconds = 0;
  updated.phaseStartedAt = at;
  updated.updatedAt = at;
  return updated;
}

/** A recorded session lasts whole minutes, at most one day. */
export function assertSessionMinutes(minutes: number): void {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new InvalidLocalTrackingDataError(
      'Session duration must be an integer between 1 and 1440 minutes.',
    );
  }
}

/**
 * Start of work logged afterwards for a local day: it ends now (today) or at
 * the same wall-clock time on an earlier day, and never spills into the day
 * before, so the work counts for the day the person chose.
 */
export function manualSessionStart(input: {
  now: string;
  today: string;
  localDate: string;
  durationMinutes: number;
  timezone: string;
}): string {
  const { now, today, localDate, durationMinutes, timezone } = input;
  if (!isValidLocalDate(localDate)) {
    throw new InvalidLocalTrackingDataError('Session day must be a valid date.');
  }
  if (localDate > today) {
    throw new InvalidLocalTrackingDataError('Session cannot start in the future.');
  }
  const end =
    localDate === today
      ? assertValidTimestamp(now, 'Current time')
      : Date.parse(zonedDateTimeToUtc(localDate, localTimeOf(now, timezone), timezone));
  const dayStart = Date.parse(startOfLocalDay(localDate, timezone));
  return new Date(Math.max(dayStart, end - durationMinutes * 60_000)).toISOString();
}

export function completeLocalSession(
  session: LocalWorkSession,
  at: string,
  resultNote: string | null,
  correctedMinutes?: number,
): LocalWorkSession {
  requireRunning(session);
  if (correctedMinutes !== undefined) assertSessionMinutes(correctedMinutes);
  if (assertValidTimestamp(at, 'Session end') < assertValidTimestamp(session.startedAt, 'Session start')) {
    throw new InvalidLocalTrackingDataError('Session cannot end before it starts.');
  }

  const updated = { ...session };
  if (updated.pausedAt === null) captureRunningSegment(updated, at);
  updated.endedAt = at;
  updated.durationMinutes =
    correctedMinutes ?? Math.max(1, Math.floor(updated.focusedSeconds / 60));
  updated.resultNote = resultNote;
  updated.status = 'COMPLETED';
  updated.updatedAt = at;
  return updated;
}

export function abandonLocalSession(session: LocalWorkSession, at: string): LocalWorkSession {
  requireRunning(session);
  return { ...session, status: 'ABANDONED', updatedAt: at };
}

export function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export const localDateInTimezone: LocalTodayProvider = (timezone, now) => {
  const timestamp = assertValidTimestamp(now, 'Current time');
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(timestamp));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    throw new InvalidLocalTrackingDataError(`Timezone "${timezone}" is invalid.`);
  }
};

export function assertHabitEntry(
  habit: LocalHabit,
  input: UpsertLocalHabitEntry,
  today: string,
): void {
  if (!isValidLocalDate(input.localDate)) {
    throw new InvalidLocalTrackingDataError('Entry date must use a valid YYYY-MM-DD value.');
  }
  if (input.localDate > today) {
    throw new InvalidLocalTrackingDataError('Entry date cannot be in the future.');
  }

  const value = input.value ?? null;
  const skipReason = input.skipReason ?? null;
  if (input.status === 'SKIPPED') {
    if (skipReason === null) {
      throw new InvalidLocalTrackingDataError('Skip reason is required for a skipped entry.');
    }
    if (value !== null) {
      throw new InvalidLocalTrackingDataError('Value is not allowed for a skipped entry.');
    }
    return;
  }

  if (skipReason !== null) {
    throw new InvalidLocalTrackingDataError(
      'Skip reason is only allowed for a skipped entry.',
    );
  }
  if (habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT') {
    if (value !== null) {
      throw new InvalidLocalTrackingDataError('Value is not allowed for this habit type.');
    }
    return;
  }

  if (value === null || !Number.isInteger(value) || value < 0) {
    throw new InvalidLocalTrackingDataError(
      'Value must be a non-negative integer for this habit type.',
    );
  }
  if (input.status === 'DONE' && habit.normalTarget !== null && value < habit.normalTarget) {
    throw new InvalidLocalTrackingDataError('Value is below the normal target.');
  }
  if (input.status === 'MINIMUM') {
    if (habit.minimumTarget === null) {
      throw new InvalidLocalTrackingDataError('Habit has no minimum target.');
    }
    if (value < habit.minimumTarget) {
      throw new InvalidLocalTrackingDataError('Value is below the minimum target.');
    }
  }
}

export function assertHabitEntryRange(from: string, to: string): void {
  if (!isValidLocalDate(from) || !isValidLocalDate(to)) {
    throw new InvalidLocalTrackingDataError('Entry range must use valid YYYY-MM-DD values.');
  }
  if (from > to) {
    throw new InvalidLocalTrackingDataError('Range start cannot be after range end.');
  }
}

export function validSkipReasons(): readonly LocalSkipReason[] {
  return [
    'NO_TIME',
    'TIRED',
    'TOO_HARD',
    'DID_NOT_KNOW_WHAT_TO_DO',
    'FORGOT',
    'LOW_MOTIVATION',
    'OTHER',
  ];
}

export function validHabitEntryStatuses(): readonly LocalHabitEntryStatus[] {
  return ['DONE', 'MINIMUM', 'SKIPPED'];
}

/** Work a habit's targets are measured in: minutes for TIME, sessions for COUNT. */
export function recordedHabitProgress(
  habit: Pick<LocalHabit, 'measurementType'>,
  sessions: readonly Pick<LocalWorkSession, 'status' | 'durationMinutes'>[],
): number | null {
  const completed = sessions.filter((session) => session.status === 'COMPLETED');
  if (habit.measurementType === 'TIME') {
    return completed.reduce((sum, session) => sum + (session.durationMinutes ?? 0), 0);
  }
  if (habit.measurementType === 'COUNT') return completed.length;
  return null;
}

/**
 * Entry implied by recorded work (spec §6, UX audit): reaching the minimum or
 * normal target marks the day, a skip never hides work that was done, and an
 * existing level is never lowered. `null` means the stored entry stays as is.
 */
export function reconcileHabitEntry(
  habit: Pick<LocalHabit, 'measurementType' | 'normalTarget' | 'minimumTarget'>,
  existing: Pick<LocalHabitEntry, 'status' | 'value'> | null,
  recorded: number | null,
): { status: Exclude<LocalHabitEntryStatus, 'SKIPPED'>; value: number } | null {
  if (recorded === null || recorded <= 0) return null;
  const reached =
    habit.normalTarget !== null && recorded >= habit.normalTarget
      ? 'DONE'
      : habit.minimumTarget !== null && recorded >= habit.minimumTarget
        ? 'MINIMUM'
        : null;
  if (reached === null || existing?.status === 'DONE') return null;
  if (existing?.status === 'MINIMUM' && reached === 'MINIMUM') return null;
  const kept = existing && existing.status !== 'SKIPPED' ? (existing.value ?? 0) : 0;
  return { status: reached, value: Math.max(recorded, kept) };
}
