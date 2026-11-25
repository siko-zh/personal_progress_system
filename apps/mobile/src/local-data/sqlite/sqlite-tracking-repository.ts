import type { LocalDatabase, LocalSqlExecutor, LocalSqlValue } from '../database';
import { createLocalId, type LocalClock, type LocalIdFactory, utcNow } from '../id';
import type {
  LocalFrequencyType,
  LocalHabit,
  LocalMeasurementType,
  LocalPriority,
  LocalTargetUnit,
} from '../planning';
import {
  InvalidLocalTrackingDataError,
  LocalSessionAlreadyActiveError,
  LocalTrackingEntityNotFoundError,
  type CompleteLocalSession,
  type CreateLocalManualSession,
  type EditLocalSession,
  type LocalCompletionStatus,
  type LocalFocusMode,
  type LocalFocusPhase,
  type LocalHabitEntry,
  type LocalHabitEntryRange,
  type LocalHabitEntryStatus,
  type LocalSkipReason,
  type LocalTodayProvider,
  type LocalTrackingMethod,
  type LocalTrackingRepository,
  type LocalTrackingRepositoryDependencies,
  type LocalWorkSession,
  type StartLocalSession,
  type UpsertLocalHabitEntry,
} from '../tracking';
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
} from '../tracking-state';
import { addDays, startOfLocalDay } from '../time';
import { LocalWorkspaceNotFoundError } from '../workspace';

type WorkspaceRow = { id: string; timezone: string };

type WorkSessionRow = {
  id: string;
  workspace_id: string;
  task_id: string | null;
  task_title: string | null;
  habit_id: string | null;
  habit_title: string | null;
  title: string | null;
  goal_id: string | null;
  goal_title: string | null;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number | null;
  focus_mode: LocalFocusMode;
  planned_minutes: number | null;
  focus_minutes: number;
  short_break_minutes: number;
  long_break_minutes: number;
  cycles_before_long_break: number;
  current_phase: LocalFocusPhase;
  phase_started_at: string;
  phase_elapsed_seconds: number;
  focused_seconds: number;
  completed_focus_cycles: number;
  paused_at: string | null;
  tracking_method: LocalTrackingMethod;
  result_note: string | null;
  completion_status: LocalCompletionStatus;
  created_at: string;
  updated_at: string;
};

type HabitEntryRow = {
  id: string;
  workspace_id: string;
  habit_id: string;
  local_date: string;
  status: LocalHabitEntryStatus;
  value: number | null;
  note: string | null;
  skip_reason: LocalSkipReason | null;
  created_at: string;
  updated_at: string;
};

type TaskLinkRow = {
  id: string;
  title: string;
  habit_id: string | null;
  goal_id: string | null;
  area_id: string | null;
  estimated_minutes: number | null;
};

type HabitRow = {
  id: string;
  workspace_id: string;
  goal_id: string | null;
  area_id: string | null;
  title: string;
  description: string | null;
  measurement_type: LocalMeasurementType;
  frequency_type: LocalFrequencyType;
  frequency_config: string | null;
  normal_target: number | null;
  minimum_target: number | null;
  target_unit: LocalTargetUnit | null;
  preferred_time_windows: string;
  avoid_time_windows: string;
  priority: LocalPriority;
  active: number;
  created_at: string;
  updated_at: string;
};

type SessionLinks = {
  taskId: string | null;
  taskTitle: string | null;
  habitId: string | null;
  habitTitle: string | null;
  plannedMinutes: number | null;
  goalId: string | null;
  goalTitle: string | null;
};

const mapSession = (row: WorkSessionRow): LocalWorkSession => ({
  id: row.id,
  workspaceId: row.workspace_id,
  taskId: row.task_id,
  taskTitle: row.task_title,
  habitId: row.habit_id,
  habitTitle: row.habit_title,
  title: row.title,
  goalId: row.goal_id,
  goalTitle: row.goal_title,
  startedAt: row.started_at,
  endedAt: row.ended_at,
  durationMinutes: row.duration_minutes,
  focusMode: row.focus_mode,
  plannedMinutes: row.planned_minutes,
  focusMinutes: row.focus_minutes,
  shortBreakMinutes: row.short_break_minutes,
  longBreakMinutes: row.long_break_minutes,
  cyclesBeforeLongBreak: row.cycles_before_long_break,
  currentPhase: row.current_phase,
  phaseStartedAt: row.phase_started_at,
  phaseElapsedSeconds: row.phase_elapsed_seconds,
  focusedSeconds: row.focused_seconds,
  completedFocusCycles: row.completed_focus_cycles,
  pausedAt: row.paused_at,
  trackingMethod: row.tracking_method,
  resultNote: row.result_note,
  status: row.completion_status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapEntry = (row: HabitEntryRow): LocalHabitEntry => ({
  id: row.id,
  workspaceId: row.workspace_id,
  habitId: row.habit_id,
  localDate: row.local_date,
  status: row.status,
  value: row.value,
  note: row.note,
  skipReason: row.skip_reason,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapHabit = (row: HabitRow): LocalHabit => ({
  id: row.id,
  workspaceId: row.workspace_id,
  goalId: row.goal_id,
  areaId: row.area_id,
  title: row.title,
  description: row.description,
  measurementType: row.measurement_type,
  frequencyType: row.frequency_type,
  frequencyConfig: row.frequency_config,
  normalTarget: row.normal_target,
  minimumTarget: row.minimum_target,
  targetUnit: row.target_unit,
  preferredTimeWindows: row.preferred_time_windows,
  avoidTimeWindows: row.avoid_time_windows,
  priority: row.priority,
  active: row.active === 1,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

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

export class SqliteLocalTrackingRepository implements LocalTrackingRepository {
  private readonly idFactory: LocalIdFactory;
  private readonly clock: LocalClock;
  private readonly today: LocalTodayProvider;

  constructor(
    private readonly database: LocalDatabase,
    dependencies: LocalTrackingRepositoryDependencies = {},
  ) {
    this.idFactory = dependencies.idFactory ?? createLocalId;
    this.clock = dependencies.clock ?? utcNow;
    this.today = dependencies.today ?? localDateInTimezone;
  }

  async listSessions(limit = 100): Promise<LocalWorkSession[]> {
    const workspace = await this.workspace(this.database);
    const effectiveLimit = Math.min(200, Math.max(1, Math.trunc(limit)));
    const rows = await this.database.all<WorkSessionRow>(
      `SELECT * FROM local_work_sessions
       WHERE workspace_id = ? ORDER BY started_at DESC, id DESC LIMIT ?`,
      [workspace.id, effectiveLimit],
    );
    return rows.map(mapSession);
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
    const workspace = await this.workspace(this.database);
    const rows = await this.database.all<WorkSessionRow>(
      `SELECT * FROM local_work_sessions
       WHERE workspace_id = ? AND started_at >= ? AND started_at < ?
       ORDER BY started_at ASC, id ASC`,
      [workspace.id, new Date(from).toISOString(), new Date(to).toISOString()],
    );
    return rows.map(mapSession);
  }

  async getSession(id: string): Promise<LocalWorkSession | null> {
    const row = await this.database.first<WorkSessionRow>(
      `SELECT session.* FROM local_work_sessions session
       JOIN local_workspace workspace ON workspace.id = session.workspace_id
       WHERE workspace.singleton_key = 1 AND session.id = ?`,
      [id],
    );
    return row ? mapSession(row) : null;
  }

  async getActiveSession(): Promise<LocalWorkSession | null> {
    const row = await this.database.first<WorkSessionRow>(
      `SELECT session.* FROM local_work_sessions session
       JOIN local_workspace workspace ON workspace.id = session.workspace_id
       WHERE workspace.singleton_key = 1 AND session.completion_status = 'RUNNING'`,
    );
    return row ? mapSession(row) : null;
  }

  async startSession(input: StartLocalSession): Promise<LocalWorkSession> {
    let created: LocalWorkSession | null = null;
    await this.database.transaction(async (transaction) => {
      const workspace = await this.workspace(transaction);
      const active = await transaction.first<{ id: string }>(
        `SELECT id FROM local_work_sessions
         WHERE workspace_id = ? AND completion_status = 'RUNNING'`,
        [workspace.id],
      );
      if (active) throw new LocalSessionAlreadyActiveError();

      const links = await this.resolveLinks(
        transaction,
        workspace.id,
        input.taskId ?? null,
        input.habitId,
      );
      const now = this.clock();
      assertValidTimestamp(now, 'Session start');
      const plannedMinutes =
        input.plannedMinutes !== undefined ? input.plannedMinutes : links.plannedMinutes;
      const session: LocalWorkSession = {
        id: this.idFactory(),
        workspaceId: workspace.id,
        taskId: links.taskId,
        taskTitle: links.taskTitle,
        habitId: links.habitId,
        habitTitle: links.habitTitle,
        title:
          normalizedSessionTitle(input.title) ?? links.taskTitle ?? links.habitTitle ?? null,
        goalId: links.goalId,
        goalTitle: links.goalTitle,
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
      await this.insertSession(transaction, session);
      created = session;
    });
    if (!created) throw new InvalidLocalTrackingDataError('Session could not be created.');
    return created;
  }

  async pauseSession(id: string): Promise<LocalWorkSession> {
    return this.updateSession(id, (session) => pauseLocalSession(session, this.clock()));
  }

  async resumeSession(id: string): Promise<LocalWorkSession> {
    return this.updateSession(id, (session) => resumeLocalSession(session, this.clock()));
  }

  async advanceSessionPhase(id: string): Promise<LocalWorkSession> {
    return this.updateSession(id, (session) =>
      advanceLocalSessionPhase(session, this.clock()),
    );
  }

  async completeSession(
    id: string,
    input: CompleteLocalSession = {},
  ): Promise<LocalWorkSession> {
    assertTextLength(input.resultNote, 'Result note');
    let completed: LocalWorkSession | null = null;
    await this.database.transaction(async (transaction) => {
      const session = await this.requireSession(transaction, id);
      const updated = completeLocalSession(
        session,
        this.clock(),
        input.resultNote ?? null,
        input.durationMinutes,
      );
      await this.updateSessionRow(transaction, updated);
      if (input.completeTask && updated.taskId) {
        const result = await transaction.run(
          `UPDATE local_tasks SET status = 'COMPLETED', skip_reason = NULL,
           completed_at = COALESCE(completed_at, ?), updated_at = ? WHERE id = ? AND workspace_id = ?`,
          [updated.updatedAt, updated.updatedAt, updated.taskId, updated.workspaceId],
        );
        if (result.changes === 0) {
          throw new LocalTrackingEntityNotFoundError('Task', updated.taskId);
        }
      }
      if (updated.habitId) {
        await this.reconcileHabitDay(transaction, updated.habitId, updated.startedAt);
      }
      completed = updated;
    });
    if (!completed) throw new InvalidLocalTrackingDataError('Session could not be completed.');
    return completed;
  }

  async abandonSession(id: string): Promise<LocalWorkSession> {
    return this.updateSession(id, (session) => abandonLocalSession(session, this.clock()));
  }

  async createManualSession(input: CreateLocalManualSession): Promise<LocalWorkSession> {
    assertSessionMinutes(input.durationMinutes);
    assertTextLength(input.resultNote, 'Result note');
    let created: LocalWorkSession | null = null;
    await this.database.transaction(async (transaction) => {
      const workspace = await this.workspace(transaction);
      const links = await this.resolveLinks(
        transaction,
        workspace.id,
        input.taskId ?? null,
        input.habitId,
      );
      const now = this.clock();
      const nowTimestamp = assertValidTimestamp(now, 'Current time');
      const today = this.today(workspace.timezone, now);
      const startedTimestamp = assertValidTimestamp(
        input.startedAt ??
          manualSessionStart({
            now,
            today,
            localDate: input.localDate ?? today,
            durationMinutes: input.durationMinutes,
            timezone: workspace.timezone,
          }),
        'Session start',
      );
      // Canonical ISO form keeps lexicographic range queries correct.
      const startedAt = new Date(startedTimestamp).toISOString();
      if (startedTimestamp > nowTimestamp) {
        throw new InvalidLocalTrackingDataError('Session cannot start in the future.');
      }
      const session: LocalWorkSession = {
        id: this.idFactory(),
        workspaceId: workspace.id,
        taskId: links.taskId,
        taskTitle: links.taskTitle,
        habitId: links.habitId,
        habitTitle: links.habitTitle,
        title:
          normalizedSessionTitle(input.title) ?? links.taskTitle ?? links.habitTitle ?? null,
        goalId: links.goalId,
        goalTitle: links.goalTitle,
        startedAt,
        endedAt: new Date(startedTimestamp + input.durationMinutes * 60_000).toISOString(),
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
      await this.insertSession(transaction, session);
      if (session.habitId) {
        await this.reconcileHabitDay(transaction, session.habitId, session.startedAt);
      }
      created = session;
    });
    if (!created) throw new InvalidLocalTrackingDataError('Manual session could not be created.');
    return created;
  }

  async editSession(id: string, input: EditLocalSession): Promise<LocalWorkSession> {
    assertTextLength(input.resultNote, 'Result note');
    let saved: LocalWorkSession | null = null;
    await this.database.transaction(async (transaction) => {
      const workspace = await this.workspace(transaction);
      const session = await this.requireSession(transaction, id);
      const updated = editedLocalSession(session, input, { timezone: workspace.timezone, now: this.clock() });
      await this.changeHabitWork(transaction, workspace, session, updated, async () => {
        await this.updateSessionRow(transaction, updated);
        await transaction.run(
          'UPDATE local_work_sessions SET started_at = ? WHERE id = ? AND workspace_id = ?',
          [updated.startedAt, id, workspace.id],
        );
      });
      saved = updated;
    });
    if (!saved) throw new InvalidLocalTrackingDataError('Session could not be updated.');
    return saved;
  }

  async deleteSession(id: string): Promise<void> {
    await this.database.transaction(async (transaction) => {
      const workspace = await this.workspace(transaction);
      const session = await this.requireSession(transaction, id);
      if (session.status !== 'COMPLETED') {
        throw new InvalidLocalTrackingDataError('Only finished work can be deleted.');
      }
      await this.changeHabitWork(transaction, workspace, session, null, async () => {
        await transaction.run('DELETE FROM local_work_sessions WHERE id = ? AND workspace_id = ?', [id, workspace.id]);
      });
    });
  }

  /** Runs `change` on the work of `before`'s habit and keeps each affected day's entry in line. */
  private async changeHabitWork(
    executor: LocalSqlExecutor,
    workspace: WorkspaceRow,
    before: LocalWorkSession,
    after: LocalWorkSession | null,
    change: () => Promise<void>,
  ): Promise<void> {
    if (!before.habitId) {
      await change();
      return;
    }
    const habit = await this.requireHabit(executor, workspace.id, before.habitId);
    const days = [...new Set([before, after].filter((item) => item !== null).map((item) => localDateInTimezone(workspace.timezone, item.startedAt)))];
    const recordedBefore = new Map<string, number | null>();
    for (const day of days) recordedBefore.set(day, await this.recordedForDay(executor, workspace, habit, day));
    await change();
    const now = this.clock();
    for (const localDate of days) {
      const existing = await executor.first<HabitEntryRow>(
        'SELECT * FROM local_habit_entries WHERE workspace_id = ? AND habit_id = ? AND local_date = ?',
        [workspace.id, habit.id, localDate],
      );
      const next = resyncHabitEntry(
        habit,
        existing ? { status: existing.status, value: existing.value } : null,
        recordedBefore.get(localDate) ?? null,
        await this.recordedForDay(executor, workspace, habit, localDate),
      );
      if (next === 'delete' && existing) {
        await executor.run('DELETE FROM local_habit_entries WHERE id = ? AND workspace_id = ?', [existing.id, workspace.id]);
      } else if (next && next !== 'delete' && existing) {
        await executor.run(
          `UPDATE local_habit_entries SET status = ?, value = ?, skip_reason = NULL, updated_at = ?
           WHERE id = ? AND workspace_id = ?`,
          [next.status, next.value, now, existing.id, workspace.id],
        );
      } else if (next && next !== 'delete') {
        await executor.run(
          `INSERT INTO local_habit_entries (
            id, workspace_id, habit_id, local_date, status, value, note,
            skip_reason, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
          [this.idFactory(), workspace.id, habit.id, localDate, next.status, next.value, now, now],
        );
      }
    }
  }

  async listHabitEntries(
    habitId: string,
    range: LocalHabitEntryRange = {},
  ): Promise<LocalHabitEntry[]> {
    const workspace = await this.workspace(this.database);
    await this.requireHabit(this.database, workspace.id, habitId);
    const to = range.to ?? this.today(workspace.timezone, this.clock());
    const from = range.from ?? subtractDays(to, 29);
    assertHabitEntryRange(from, to);
    const rows = await this.database.all<HabitEntryRow>(
      `SELECT * FROM local_habit_entries
       WHERE workspace_id = ? AND habit_id = ? AND local_date BETWEEN ? AND ?
       ORDER BY local_date ASC`,
      [workspace.id, habitId, from, to],
    );
    return rows.map(mapEntry);
  }

  async listAllHabitEntries(range: Required<LocalHabitEntryRange>): Promise<LocalHabitEntry[]> {
    assertHabitEntryRange(range.from, range.to);
    const workspace = await this.workspace(this.database);
    const rows = await this.database.all<HabitEntryRow>(
      `SELECT * FROM local_habit_entries
       WHERE workspace_id = ? AND local_date BETWEEN ? AND ?
       ORDER BY local_date ASC, habit_id ASC`,
      [workspace.id, range.from, range.to],
    );
    return rows.map(mapEntry);
  }

  async upsertHabitEntry(input: UpsertLocalHabitEntry): Promise<LocalHabitEntry> {
    assertTextLength(input.note, 'Entry note');
    let saved: LocalHabitEntry | null = null;
    await this.database.transaction(async (transaction) => {
      const workspace = await this.workspace(transaction);
      const habit = await this.requireHabit(transaction, workspace.id, input.habitId);
      const now = this.clock();
      assertHabitEntry(habit, input, this.today(workspace.timezone, now));
      // A skip never hides work that already reached a target that day.
      const kept =
        input.status === 'SKIPPED'
          ? reconcileHabitEntry(
              habit,
              null,
              await this.recordedForDay(transaction, workspace, habit, input.localDate),
            )
          : null;
      const existing = await transaction.first<HabitEntryRow>(
        `SELECT * FROM local_habit_entries
         WHERE workspace_id = ? AND habit_id = ? AND local_date = ?`,
        [workspace.id, input.habitId, input.localDate],
      );
      const entry: LocalHabitEntry = {
        id: existing?.id ?? this.idFactory(),
        workspaceId: workspace.id,
        habitId: input.habitId,
        localDate: input.localDate,
        status: kept?.status ?? input.status,
        value: kept?.value ?? input.value ?? null,
        note: input.note ?? null,
        skipReason: kept ? null : (input.skipReason ?? null),
        createdAt: existing?.created_at ?? now,
        updatedAt: now,
      };
      if (existing) {
        await transaction.run(
          `UPDATE local_habit_entries SET status = ?, value = ?, note = ?,
           skip_reason = ?, updated_at = ? WHERE id = ? AND workspace_id = ?`,
          [
            entry.status,
            entry.value,
            entry.note,
            entry.skipReason,
            entry.updatedAt,
            entry.id,
            entry.workspaceId,
          ],
        );
      } else {
        await transaction.run(
          `INSERT INTO local_habit_entries (
            id, workspace_id, habit_id, local_date, status, value, note,
            skip_reason, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            entry.id,
            entry.workspaceId,
            entry.habitId,
            entry.localDate,
            entry.status,
            entry.value,
            entry.note,
            entry.skipReason,
            entry.createdAt,
            entry.updatedAt,
          ],
        );
      }
      saved = entry;
    });
    if (!saved) throw new InvalidLocalTrackingDataError('Habit entry could not be saved.');
    return saved;
  }

  async deleteHabitEntry(habitId: string, localDate: string): Promise<void> {
    if (!isValidLocalDate(localDate)) {
      throw new InvalidLocalTrackingDataError('Entry date must use a valid YYYY-MM-DD value.');
    }
    const workspace = await this.workspace(this.database);
    await this.requireHabit(this.database, workspace.id, habitId);
    await this.database.run(
      'DELETE FROM local_habit_entries WHERE workspace_id = ? AND habit_id = ? AND local_date = ?',
      [workspace.id, habitId, localDate],
    );
  }

  /** Keeps the day's habit entry in line with the work recorded for it. */
  private async reconcileHabitDay(
    executor: LocalSqlExecutor,
    habitId: string,
    startedAt: string,
  ): Promise<void> {
    const workspace = await this.workspace(executor);
    const habit = await this.requireHabit(executor, workspace.id, habitId);
    const localDate = localDateInTimezone(workspace.timezone, startedAt);
    const recorded = await this.recordedForDay(executor, workspace, habit, localDate);
    const existing = await executor.first<HabitEntryRow>(
      'SELECT * FROM local_habit_entries WHERE workspace_id = ? AND habit_id = ? AND local_date = ?',
      [workspace.id, habitId, localDate],
    );
    const reconciled = reconcileHabitEntry(
      habit,
      existing ? { status: existing.status, value: existing.value } : null,
      recorded,
    );
    if (!reconciled) return;
    const now = this.clock();
    if (existing) {
      await executor.run(
        `UPDATE local_habit_entries SET status = ?, value = ?, skip_reason = NULL, updated_at = ?
         WHERE id = ? AND workspace_id = ?`,
        [reconciled.status, reconciled.value, now, existing.id, workspace.id],
      );
    } else {
      await executor.run(
        `INSERT INTO local_habit_entries (
          id, workspace_id, habit_id, local_date, status, value, note,
          skip_reason, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
        [this.idFactory(), workspace.id, habitId, localDate, reconciled.status, reconciled.value, now, now],
      );
    }
  }

  /** Minutes (TIME) or sessions (COUNT) recorded for a habit on a local date. */
  private async recordedForDay(
    executor: LocalSqlExecutor,
    workspace: WorkspaceRow,
    habit: LocalHabit,
    localDate: string,
  ): Promise<number | null> {
    const rows = await executor.all<Pick<WorkSessionRow, 'completion_status' | 'duration_minutes'>>(
      `SELECT completion_status, duration_minutes FROM local_work_sessions
       WHERE workspace_id = ? AND habit_id = ? AND started_at >= ? AND started_at < ?`,
      [
        workspace.id,
        habit.id,
        startOfLocalDay(localDate, workspace.timezone),
        startOfLocalDay(addDays(localDate, 1), workspace.timezone),
      ],
    );
    return recordedHabitProgress(
      habit,
      rows.map((row) => ({ status: row.completion_status, durationMinutes: row.duration_minutes })),
    );
  }

  private async updateSession(
    id: string,
    update: (session: LocalWorkSession) => LocalWorkSession,
  ): Promise<LocalWorkSession> {
    let saved: LocalWorkSession | null = null;
    await this.database.transaction(async (transaction) => {
      const updated = update(await this.requireSession(transaction, id));
      await this.updateSessionRow(transaction, updated);
      saved = updated;
    });
    if (!saved) throw new InvalidLocalTrackingDataError('Session could not be updated.');
    return saved;
  }

  private async workspace(executor: LocalSqlExecutor): Promise<WorkspaceRow> {
    const workspace = await executor.first<WorkspaceRow>(
      'SELECT id, timezone FROM local_workspace WHERE singleton_key = 1',
    );
    if (!workspace) throw new LocalWorkspaceNotFoundError();
    return workspace;
  }

  private async requireSession(
    executor: LocalSqlExecutor,
    id: string,
  ): Promise<LocalWorkSession> {
    const row = await executor.first<WorkSessionRow>(
      `SELECT session.* FROM local_work_sessions session
       JOIN local_workspace workspace ON workspace.id = session.workspace_id
       WHERE workspace.singleton_key = 1 AND session.id = ?`,
      [id],
    );
    if (!row) throw new LocalTrackingEntityNotFoundError('Work session', id);
    return mapSession(row);
  }

  private async requireHabit(
    executor: LocalSqlExecutor,
    workspaceId: string,
    id: string,
  ): Promise<LocalHabit> {
    const row = await executor.first<HabitRow>(
      'SELECT * FROM local_habits WHERE workspace_id = ? AND id = ?',
      [workspaceId, id],
    );
    if (!row) throw new LocalTrackingEntityNotFoundError('Habit', id);
    return mapHabit(row);
  }

  private async resolveLinks(
    executor: LocalSqlExecutor,
    workspaceId: string,
    taskId: string | null,
    requestedHabitId: string | null | undefined,
  ): Promise<SessionLinks> {
    const task = taskId
      ? await executor.first<TaskLinkRow>(
          `SELECT id, title, habit_id, goal_id, area_id, estimated_minutes
           FROM local_tasks WHERE workspace_id = ? AND id = ?`,
          [workspaceId, taskId],
        )
      : null;
    if (taskId && !task) throw new LocalTrackingEntityNotFoundError('Task', taskId);

    const habitId = requestedHabitId !== undefined ? requestedHabitId : task?.habit_id ?? null;
    const habit = habitId ? await this.requireHabit(executor, workspaceId, habitId) : null;
    let goalId: string | null = null;
    if (task?.goal_id) {
      goalId = task.goal_id;
    } else if (task?.area_id) {
      goalId = await this.areaGoalId(executor, workspaceId, task.area_id);
    } else if (habit?.goalId) {
      goalId = habit.goalId;
    } else if (habit?.areaId) {
      goalId = await this.areaGoalId(executor, workspaceId, habit.areaId);
    }
    const goal = goalId
      ? await executor.first<{ id: string; title: string }>(
          'SELECT id, title FROM local_goals WHERE workspace_id = ? AND id = ?',
          [workspaceId, goalId],
        )
      : null;

    return {
      taskId: task?.id ?? null,
      taskTitle: task?.title ?? null,
      habitId: habit?.id ?? null,
      habitTitle: habit?.title ?? null,
      plannedMinutes:
        task?.estimated_minutes ??
        (habit?.measurementType === 'TIME' ? habit.normalTarget : null),
      goalId: goal?.id ?? null,
      goalTitle: goal?.title ?? null,
    };
  }

  private async areaGoalId(
    executor: LocalSqlExecutor,
    workspaceId: string,
    areaId: string,
  ): Promise<string | null> {
    const area = await executor.first<{ goal_id: string }>(
      'SELECT goal_id FROM local_areas WHERE workspace_id = ? AND id = ?',
      [workspaceId, areaId],
    );
    return area?.goal_id ?? null;
  }

  private async insertSession(
    executor: LocalSqlExecutor,
    session: LocalWorkSession,
  ): Promise<void> {
    await executor.run(
      `INSERT INTO local_work_sessions (
        id, workspace_id, task_id, task_title, habit_id, habit_title, title,
        goal_id, goal_title, started_at, ended_at, duration_minutes, focus_mode,
        planned_minutes, focus_minutes, short_break_minutes, long_break_minutes,
        cycles_before_long_break, current_phase, phase_started_at,
        phase_elapsed_seconds, focused_seconds, completed_focus_cycles, paused_at,
        tracking_method, result_note, completion_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      this.sessionParameters(session),
    );
  }

  private async updateSessionRow(
    executor: LocalSqlExecutor,
    session: LocalWorkSession,
  ): Promise<void> {
    const result = await executor.run(
      `UPDATE local_work_sessions SET ended_at = ?, duration_minutes = ?,
       current_phase = ?, phase_started_at = ?, phase_elapsed_seconds = ?,
       focused_seconds = ?, completed_focus_cycles = ?, paused_at = ?, result_note = ?,
       completion_status = ?, updated_at = ? WHERE id = ? AND workspace_id = ?`,
      [
        session.endedAt,
        session.durationMinutes,
        session.currentPhase,
        session.phaseStartedAt,
        session.phaseElapsedSeconds,
        session.focusedSeconds,
        session.completedFocusCycles,
        session.pausedAt,
        session.resultNote,
        session.status,
        session.updatedAt,
        session.id,
        session.workspaceId,
      ],
    );
    if (result.changes === 0) {
      throw new LocalTrackingEntityNotFoundError('Work session', session.id);
    }
  }

  private sessionParameters(session: LocalWorkSession): LocalSqlValue[] {
    return [
      session.id,
      session.workspaceId,
      session.taskId,
      session.taskTitle,
      session.habitId,
      session.habitTitle,
      session.title,
      session.goalId,
      session.goalTitle,
      session.startedAt,
      session.endedAt,
      session.durationMinutes,
      session.focusMode,
      session.plannedMinutes,
      session.focusMinutes,
      session.shortBreakMinutes,
      session.longBreakMinutes,
      session.cyclesBeforeLongBreak,
      session.currentPhase,
      session.phaseStartedAt,
      session.phaseElapsedSeconds,
      session.focusedSeconds,
      session.completedFocusCycles,
      session.pausedAt,
      session.trackingMethod,
      session.resultNote,
      session.status,
      session.createdAt,
      session.updatedAt,
    ];
  }
}
