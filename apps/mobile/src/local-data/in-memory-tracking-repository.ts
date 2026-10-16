import { createLocalId, type LocalClock, type LocalIdFactory, utcNow } from './id';
import type {
  LocalArea,
  LocalGoal,
  LocalHabit,
  LocalPlanningRepository,
  LocalTask,
} from './planning';
import {
  InvalidLocalTrackingDataError,
  LocalSessionAlreadyActiveError,
  LocalTrackingEntityNotFoundError,
  type CompleteLocalSession,
  type CreateLocalManualSession,
  type EditLocalSession,
  type LocalHabitEntry,
  type LocalHabitEntryRange,
  type LocalTodayProvider,
  type LocalTrackingRepository,
  type LocalTrackingRepositoryDependencies,
  type LocalWorkSession,
  type StartLocalSession,
  type UpsertLocalHabitEntry,
} from './tracking';
import {
  abandonLocalSession,
  advanceLocalSessionPhase,
  assertHabitEntry,
  assertHabitEntryRange,
  assertSessionConfiguration,
  assertSessionMinutes,
  assertValidTimestamp,
  completeLocalSession,
  isValidLocalDate,
  localDateInTimezone,
  manualSessionStart,
  normalizedSessionTitle,
  pauseLocalSession,
  reconcileHabitEntry,
  editedLocalSession,
  resyncHabitEntry,
  recordedHabitProgress,
  resumeLocalSession,
} from './tracking-state';

type SessionLinks = {
  task: LocalTask | null;
  habit: LocalHabit | null;
  area: LocalArea | null;
  goal: LocalGoal | null;
};

function copy<T extends object>(value: T): T {
  return { ...value };
}

function subtractDays(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function assertTextLength(value: string | null | undefined, field: string): void {
  if (value != null && value.length > 2000) {
    throw new InvalidLocalTrackingDataError(`${field} must not exceed 2000 characters.`);
  }
}

export class InMemoryLocalTrackingRepository implements LocalTrackingRepository {
  private readonly sessions = new Map<string, LocalWorkSession>();
  private readonly entries = new Map<string, LocalHabitEntry>();
  private readonly idFactory: LocalIdFactory;
  private readonly clock: LocalClock;
  private readonly today: LocalTodayProvider;
  private readonly timezone: string;

  constructor(
    private readonly workspaceId: string,
    private readonly planning: LocalPlanningRepository,
    dependencies: LocalTrackingRepositoryDependencies = {},
  ) {
    this.idFactory = dependencies.idFactory ?? createLocalId;
    this.clock = dependencies.clock ?? utcNow;
    this.today = dependencies.today ?? localDateInTimezone;
    this.timezone = dependencies.timezone ?? 'UTC';
  }

  async listSessions(limit = 100): Promise<LocalWorkSession[]> {
    const effectiveLimit = Math.min(200, Math.max(1, Math.trunc(limit)));
    return [...this.sessions.values()]
      .sort((left, right) =>
        left.startedAt === right.startedAt
          ? right.id.localeCompare(left.id)
          : right.startedAt.localeCompare(left.startedAt),
      )
      .slice(0, effectiveLimit)
      .map(copy);
  }

  async listSessionsBetween(
    fromInclusive: string,
    toExclusive: string,
  ): Promise<LocalWorkSession[]> {
    const from = assertValidTimestamp(fromInclusive, 'Range start');
    const to = assertValidTimestamp(toExclusive, 'Range end');
    if (from > to) {
      throw new InvalidLocalTrackingDataError('Range start cannot be after range end.');
    }
    return [...this.sessions.values()]
      .filter((session) => {
        const started = Date.parse(session.startedAt);
        return started >= from && started < to;
      })
      .sort((left, right) =>
        left.startedAt === right.startedAt
          ? left.id.localeCompare(right.id)
          : left.startedAt.localeCompare(right.startedAt),
      )
      .map(copy);
  }

  async getSession(id: string): Promise<LocalWorkSession | null> {
    const session = this.sessions.get(id);
    return session ? copy(session) : null;
  }

  async getActiveSession(): Promise<LocalWorkSession | null> {
    const active = [...this.sessions.values()].find((session) => session.status === 'RUNNING');
    return active ? copy(active) : null;
  }

  async startSession(input: StartLocalSession): Promise<LocalWorkSession> {
    if (await this.getActiveSession()) throw new LocalSessionAlreadyActiveError();

    const links = await this.resolveLinks(input.taskId ?? null, input.habitId);
    const now = this.clock();
    assertValidTimestamp(now, 'Session start');
    const plannedMinutes =
      input.plannedMinutes !== undefined
        ? input.plannedMinutes
        : (links.task?.estimatedMinutes ??
          (links.habit?.measurementType === 'TIME' ? links.habit.normalTarget : null));
    const session: LocalWorkSession = {
      id: this.idFactory(),
      workspaceId: this.workspaceId,
      taskId: links.task?.id ?? null,
      taskTitle: links.task?.title ?? null,
      habitId: links.habit?.id ?? null,
      habitTitle: links.habit?.title ?? null,
      title:
        normalizedSessionTitle(input.title) ?? links.task?.title ?? links.habit?.title ?? null,
      goalId: links.goal?.id ?? null,
      goalTitle: links.goal?.title ?? null,
      startedAt: now,
      endedAt: null,
      durationMinutes: null,
      focusMode: input.mode ?? 'SIMPLE',
      plannedMinutes,
      focusMinutes: input.focusMinutes ?? 25,
      shortBreakMinutes: input.shortBreakMinutes ?? 5,
      longBreakMinutes: input.longBreakMinutes ?? 15,
      cyclesBeforeLongBreak: input.cyclesBeforeLongBreak ?? 4,
      currentPhase: 'FOCUS',
      phaseStartedAt: now,
      phaseElapsedSeconds: 0,
      focusedSeconds: 0,
      completedFocusCycles: 0,
      pausedAt: null,
      trackingMethod: 'TIMER',
      resultNote: null,
      status: 'RUNNING',
      createdAt: now,
      updatedAt: now,
    };
    assertSessionConfiguration(session);
    this.sessions.set(session.id, session);
    return copy(session);
  }

  async pauseSession(id: string): Promise<LocalWorkSession> {
    return this.replaceSession(id, (session) => pauseLocalSession(session, this.clock()));
  }

  async resumeSession(id: string): Promise<LocalWorkSession> {
    return this.replaceSession(id, (session) => resumeLocalSession(session, this.clock()));
  }

  async advanceSessionPhase(id: string): Promise<LocalWorkSession> {
    return this.replaceSession(id, (session) =>
      advanceLocalSessionPhase(session, this.clock()),
    );
  }

  async completeSession(
    id: string,
    input: CompleteLocalSession = {},
  ): Promise<LocalWorkSession> {
    assertTextLength(input.resultNote, 'Result note');
    const session = await this.requireSession(id);
    const updated = completeLocalSession(
      session,
      this.clock(),
      input.resultNote ?? null,
      input.durationMinutes,
    );
    if (input.completeTask && updated.taskId) {
      await this.planning.updateTask(updated.taskId, { status: 'COMPLETED' });
    }
    this.sessions.set(id, updated);
    if (updated.habitId) await this.reconcileHabitDay(updated.habitId, updated.startedAt);
    return copy(updated);
  }

  async abandonSession(id: string): Promise<LocalWorkSession> {
    return this.replaceSession(id, (session) => abandonLocalSession(session, this.clock()));
  }

  async createManualSession(input: CreateLocalManualSession): Promise<LocalWorkSession> {
    assertSessionMinutes(input.durationMinutes);
    assertTextLength(input.resultNote, 'Result note');
    const links = await this.resolveLinks(input.taskId ?? null, input.habitId);
    const now = this.clock();
    const nowTimestamp = assertValidTimestamp(now, 'Current time');
    const today = this.today(this.timezone, now);
    const startedTimestamp = assertValidTimestamp(
      input.startedAt ??
        manualSessionStart({
          now,
          today,
          localDate: input.localDate ?? today,
          durationMinutes: input.durationMinutes,
          timezone: this.timezone,
        }),
      'Session start',
    );
    const startedAt = new Date(startedTimestamp).toISOString();
    if (startedTimestamp > nowTimestamp) {
      throw new InvalidLocalTrackingDataError('Session cannot start in the future.');
    }
    const endedAt = new Date(startedTimestamp + input.durationMinutes * 60_000).toISOString();
    const session: LocalWorkSession = {
      id: this.idFactory(),
      workspaceId: this.workspaceId,
      taskId: links.task?.id ?? null,
      taskTitle: links.task?.title ?? null,
      habitId: links.habit?.id ?? null,
      habitTitle: links.habit?.title ?? null,
      title:
        normalizedSessionTitle(input.title) ?? links.task?.title ?? links.habit?.title ?? null,
      goalId: links.goal?.id ?? null,
      goalTitle: links.goal?.title ?? null,
      startedAt,
      endedAt,
      durationMinutes: input.durationMinutes,
      focusMode: 'SIMPLE',
      plannedMinutes: null,
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      cyclesBeforeLongBreak: 4,
      currentPhase: 'FOCUS',
      phaseStartedAt: startedAt,
      phaseElapsedSeconds: input.durationMinutes * 60,
      focusedSeconds: input.durationMinutes * 60,
      completedFocusCycles: 0,
      pausedAt: null,
      trackingMethod: 'MANUAL',
      resultNote: input.resultNote ?? null,
      status: 'COMPLETED',
      createdAt: now,
      updatedAt: now,
    };
    this.sessions.set(session.id, session);
    if (session.habitId) await this.reconcileHabitDay(session.habitId, session.startedAt);
    return copy(session);
  }

  async editSession(id: string, input: EditLocalSession): Promise<LocalWorkSession> {
    assertTextLength(input.resultNote, 'Result note');
    const session = await this.requireSession(id);
    const updated = editedLocalSession(session, input, { timezone: this.timezone, now: this.clock() });
    await this.changeHabitWork(session, () => this.sessions.set(id, updated), updated);
    return copy(updated);
  }

  async deleteSession(id: string): Promise<void> {
    const session = await this.requireSession(id);
    if (session.status !== 'COMPLETED') {
      throw new InvalidLocalTrackingDataError('Only finished work can be deleted.');
    }
    await this.changeHabitWork(session, () => this.sessions.delete(id), null);
  }

  /** Applies `change` to the work of `before`'s habit and keeps each affected day's entry in line. */
  private async changeHabitWork(
    before: LocalWorkSession,
    change: () => void,
    after: LocalWorkSession | null,
  ): Promise<void> {
    if (!before.habitId) {
      change();
      return;
    }
    const habit = await this.requireHabit(before.habitId);
    const days = [...new Set([before, after].filter((item) => item !== null).map((item) => localDateInTimezone(this.timezone, item.startedAt)))];
    const recordedBefore = new Map(days.map((day) => [day, this.recordedForDay(habit, day)]));
    change();
    const now = this.clock();
    for (const localDate of days) {
      const key = `${habit.id}:${localDate}`;
      const existing = this.entries.get(key) ?? null;
      const next = resyncHabitEntry(habit, existing, recordedBefore.get(localDate) ?? null, this.recordedForDay(habit, localDate));
      if (next === 'delete') this.entries.delete(key);
      else if (next) {
        this.entries.set(key, {
          id: existing?.id ?? this.idFactory(),
          workspaceId: this.workspaceId,
          habitId: habit.id,
          localDate,
          status: next.status,
          value: next.value,
          note: existing?.note ?? null,
          skipReason: null,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        });
      }
    }
  }

  async listHabitEntries(
    habitId: string,
    range: LocalHabitEntryRange = {},
  ): Promise<LocalHabitEntry[]> {
    await this.requireHabit(habitId);
    const now = this.clock();
    const to = range.to ?? this.today(this.timezone, now);
    const from = range.from ?? subtractDays(to, 29);
    assertHabitEntryRange(from, to);
    return [...this.entries.values()]
      .filter(
        (entry) =>
          entry.habitId === habitId && entry.localDate >= from && entry.localDate <= to,
      )
      .sort((left, right) => left.localDate.localeCompare(right.localDate))
      .map(copy);
  }

  async listAllHabitEntries(range: Required<LocalHabitEntryRange>): Promise<LocalHabitEntry[]> {
    assertHabitEntryRange(range.from, range.to);
    return [...this.entries.values()]
      .filter((entry) => entry.localDate >= range.from && entry.localDate <= range.to)
      .sort((left, right) =>
        left.localDate === right.localDate
          ? left.habitId.localeCompare(right.habitId)
          : left.localDate.localeCompare(right.localDate),
      )
      .map(copy);
  }

  async upsertHabitEntry(input: UpsertLocalHabitEntry): Promise<LocalHabitEntry> {
    assertTextLength(input.note, 'Entry note');
    const habit = await this.requireHabit(input.habitId);
    const now = this.clock();
    const today = this.today(this.timezone, now);
    assertHabitEntry(habit, input, today);
    const kept =
      input.status === 'SKIPPED'
        ? reconcileHabitEntry(habit, null, this.recordedForDay(habit, input.localDate))
        : null;
    const key = `${input.habitId}:${input.localDate}`;
    const existing = this.entries.get(key);
    const entry: LocalHabitEntry = {
      id: existing?.id ?? this.idFactory(),
      workspaceId: this.workspaceId,
      habitId: input.habitId,
      localDate: input.localDate,
      status: kept?.status ?? input.status,
      value: kept?.value ?? input.value ?? null,
      note: input.note ?? null,
      skipReason: kept ? null : (input.skipReason ?? null),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.entries.set(key, entry);
    return copy(entry);
  }

  async deleteHabitEntry(habitId: string, localDate: string): Promise<void> {
    if (!isValidLocalDate(localDate)) {
      throw new InvalidLocalTrackingDataError('Entry date must use a valid YYYY-MM-DD value.');
    }
    await this.requireHabit(habitId);
    this.entries.delete(`${habitId}:${localDate}`);
  }

  private async reconcileHabitDay(habitId: string, startedAt: string): Promise<void> {
    const habit = await this.requireHabit(habitId);
    const localDate = localDateInTimezone(this.timezone, startedAt);
    const key = `${habitId}:${localDate}`;
    const existing = this.entries.get(key) ?? null;
    const reconciled = reconcileHabitEntry(habit, existing, this.recordedForDay(habit, localDate));
    if (!reconciled) return;
    const now = this.clock();
    this.entries.set(key, {
      id: existing?.id ?? this.idFactory(),
      workspaceId: this.workspaceId,
      habitId,
      localDate,
      status: reconciled.status,
      value: reconciled.value,
      note: existing?.note ?? null,
      skipReason: null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
  }

  private recordedForDay(habit: LocalHabit, localDate: string): number | null {
    return recordedHabitProgress(
      habit,
      [...this.sessions.values()].filter(
        (session) =>
          session.habitId === habit.id &&
          localDateInTimezone(this.timezone, session.startedAt) === localDate,
      ),
    );
  }

  private async replaceSession(
    id: string,
    update: (session: LocalWorkSession) => LocalWorkSession,
  ): Promise<LocalWorkSession> {
    const updated = update(await this.requireSession(id));
    this.sessions.set(id, updated);
    return copy(updated);
  }

  private async requireSession(id: string): Promise<LocalWorkSession> {
    const session = this.sessions.get(id);
    if (!session) throw new LocalTrackingEntityNotFoundError('Work session', id);
    return copy(session);
  }

  private async requireHabit(id: string): Promise<LocalHabit> {
    const habit = await this.planning.getHabit(id);
    if (!habit) throw new LocalTrackingEntityNotFoundError('Habit', id);
    return habit;
  }

  private async resolveLinks(
    taskId: string | null,
    requestedHabitId: string | null | undefined,
  ): Promise<SessionLinks> {
    const task = taskId ? await this.planning.getTask(taskId) : null;
    if (taskId && !task) throw new LocalTrackingEntityNotFoundError('Task', taskId);

    const habitId = requestedHabitId !== undefined ? requestedHabitId : task?.habitId ?? null;
    const habit = habitId ? await this.planning.getHabit(habitId) : null;
    if (habitId && !habit) throw new LocalTrackingEntityNotFoundError('Habit', habitId);

    const taskArea = task?.areaId ? await this.planning.getArea(task.areaId) : null;
    const habitArea =
      !task?.goalId && !taskArea && !habit?.goalId && habit?.areaId
        ? await this.planning.getArea(habit.areaId)
        : null;
    const area = taskArea ?? habitArea;
    const goalId =
      task?.goalId ?? taskArea?.goalId ?? habit?.goalId ?? habitArea?.goalId ?? null;
    const goal = goalId ? await this.planning.getGoal(goalId) : null;
    return { task, habit, area, goal };
  }
}
