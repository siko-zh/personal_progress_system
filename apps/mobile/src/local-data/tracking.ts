import type { LocalClock, LocalIdFactory } from './id';

export type LocalTrackingMethod = 'TIMER' | 'MANUAL' | 'IMPORTED';
export type LocalCompletionStatus = 'RUNNING' | 'COMPLETED' | 'ABANDONED';
export type LocalFocusMode = 'SIMPLE' | 'POMODORO';
export type LocalFocusPhase = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
export type LocalHabitEntryStatus = 'DONE' | 'MINIMUM' | 'SKIPPED';
export type LocalSkipReason =
  | 'NO_TIME'
  | 'TIRED'
  | 'TOO_HARD'
  | 'DID_NOT_KNOW_WHAT_TO_DO'
  | 'FORGOT'
  | 'LOW_MOTIVATION'
  | 'OTHER';

export type LocalWorkSession = {
  id: string;
  workspaceId: string;
  taskId: string | null;
  taskTitle: string | null;
  habitId: string | null;
  habitTitle: string | null;
  title: string | null;
  goalId: string | null;
  goalTitle: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
  focusMode: LocalFocusMode;
  plannedMinutes: number | null;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  currentPhase: LocalFocusPhase;
  phaseStartedAt: string;
  phaseElapsedSeconds: number;
  focusedSeconds: number;
  completedFocusCycles: number;
  pausedAt: string | null;
  trackingMethod: LocalTrackingMethod;
  resultNote: string | null;
  status: LocalCompletionStatus;
  createdAt: string;
  updatedAt: string;
};

export type LocalHabitEntry = {
  id: string;
  workspaceId: string;
  habitId: string;
  localDate: string;
  status: LocalHabitEntryStatus;
  value: number | null;
  note: string | null;
  skipReason: LocalSkipReason | null;
  createdAt: string;
  updatedAt: string;
};

export type StartLocalSession = {
  taskId?: string | null;
  habitId?: string | null;
  title?: string | null;
  mode?: LocalFocusMode;
  plannedMinutes?: number | null;
  focusMinutes?: number;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  cyclesBeforeLongBreak?: number;
};

export type CompleteLocalSession = {
  resultNote?: string | null;
  completeTask?: boolean;
  /** The person's own correction of the timer, e.g. it kept running; `focusedSeconds` keeps the measured time. */
  durationMinutes?: number;
};

export type CreateLocalManualSession = {
  taskId?: string | null;
  habitId?: string | null;
  title?: string | null;
  startedAt?: string;
  /** Local day the work belongs to when `startedAt` is not given; defaults to today. */
  localDate?: string;
  durationMinutes: number;
  resultNote?: string | null;
};

/** A correction of finished work: its minutes, its local day or its result. */
export type EditLocalSession = {
  durationMinutes?: number;
  /** Moves the work to this local day at the same time of day. */
  localDate?: string;
  resultNote?: string | null;
};

export type UpsertLocalHabitEntry = Pick<
  LocalHabitEntry,
  'habitId' | 'localDate' | 'status'
> &
  Partial<Pick<LocalHabitEntry, 'value' | 'note' | 'skipReason'>>;

export type LocalHabitEntryRange = {
  from?: string;
  to?: string;
};

export interface LocalTrackingRepository {
  listSessions(limit?: number): Promise<LocalWorkSession[]>;
  /** Sessions whose `startedAt` lies in [fromInclusive, toExclusive), oldest first. */
  listSessionsBetween(fromInclusive: string, toExclusive: string): Promise<LocalWorkSession[]>;
  getSession(id: string): Promise<LocalWorkSession | null>;
  getActiveSession(): Promise<LocalWorkSession | null>;
  startSession(input: StartLocalSession): Promise<LocalWorkSession>;
  pauseSession(id: string): Promise<LocalWorkSession>;
  resumeSession(id: string): Promise<LocalWorkSession>;
  advanceSessionPhase(id: string): Promise<LocalWorkSession>;
  completeSession(id: string, input?: CompleteLocalSession): Promise<LocalWorkSession>;
  abandonSession(id: string): Promise<LocalWorkSession>;
  createManualSession(input: CreateLocalManualSession): Promise<LocalWorkSession>;
  /** Corrects a completed session; the habit day follows the work recorded for it. */
  editSession(id: string, input: EditLocalSession): Promise<LocalWorkSession>;
  /** Removes a completed session; the habit day follows the work that is left. */
  deleteSession(id: string): Promise<void>;

  listHabitEntries(
    habitId: string,
    range?: LocalHabitEntryRange,
  ): Promise<LocalHabitEntry[]>;
  /** Entries of every habit with `localDate` in [from, to], oldest first. */
  listAllHabitEntries(range: Required<LocalHabitEntryRange>): Promise<LocalHabitEntry[]>;
  upsertHabitEntry(input: UpsertLocalHabitEntry): Promise<LocalHabitEntry>;
  /** Removes the day's entry (e.g. undoing a skip); recorded sessions stay. */
  deleteHabitEntry(habitId: string, localDate: string): Promise<void>;
}

export type LocalTodayProvider = (timezone: string, now: string) => string;

export type LocalTrackingRepositoryDependencies = {
  idFactory?: LocalIdFactory;
  clock?: LocalClock;
  today?: LocalTodayProvider;
  timezone?: string;
};

export class LocalTrackingEntityNotFoundError extends Error {
  readonly code = 'local_entity_not_found';

  constructor(entity: string, id: string) {
    super(`${entity} ${id} was not found in the local workspace.`);
    this.name = 'LocalTrackingEntityNotFoundError';
  }
}

export class LocalSessionAlreadyActiveError extends Error {
  readonly code = 'session_already_active';

  constructor() {
    super('A work session is already active in the local workspace.');
    this.name = 'LocalSessionAlreadyActiveError';
  }
}

export class LocalSessionNotActiveError extends Error {
  readonly code = 'session_not_active';

  constructor(id: string) {
    super(`Work session ${id} is not active.`);
    this.name = 'LocalSessionNotActiveError';
  }
}

export class InvalidLocalTrackingDataError extends Error {
  readonly code = 'invalid_session';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidLocalTrackingDataError';
  }
}
