import type { LocalDatabase, LocalSqlExecutor, LocalSqlValue } from '../database';
import { createLocalId, type LocalClock, type LocalIdFactory, utcNow } from '../id';
import {
  diffHabit,
  InvalidLocalPlanningDataError,
  LocalPlanningEntityNotFoundError,
  resolveTaskGoalId,
  taskLinkUpdate,
  type LocalHabitRevision,
  type LocalHabitRevisionSource,
  type CreateLocalArea,
  type CreateLocalAvailabilityBatch,
  type CreateLocalAvailabilityRule,
  type CreateLocalFixedCommitment,
  type CreateLocalGoal,
  type CreateLocalHabit,
  type CreateLocalTask,
  type CreatedLocalAvailabilityBatch,
  type LocalArea,
  type LocalAreaStatus,
  type LocalAvailabilityKind,
  type LocalAvailabilityRule,
  type LocalAvailabilitySource,
  type LocalFixedCommitment,
  type LocalFrequencyType,
  type LocalGoal,
  type LocalGoalStatus,
  type LocalGoalStreakNorm,
  type LocalGoalStreakNormEntry,
  type LocalHabit,
  type LocalHabitFilter,
  type LocalMeasurementType,
  type LocalPlanningRepository,
  type LocalPlanningRepositoryDependencies,
  type LocalPriority,
  type LocalScheduleSource,
  type LocalTargetUnit,
  type LocalTask,
  type LocalTaskFilter,
  type LocalTaskStatus,
  type LocalTaskType,
  type UpdateLocalArea,
  type UpdateLocalAvailabilityRule,
  type UpdateLocalFixedCommitment,
  type UpdateLocalGoal,
  type UpdateLocalHabit,
  type UpdateLocalTask,
} from '../planning';
import {
  applyTaskStatusSemantics,
  assertAvailabilityRule,
  assertDateOrder,
  assertFixedCommitment,
  assertGoalStreakNorm,
  assertGoalStreakNormBatch,
  assertHabitTargets,
  assertScheduleOrder,
  assertTaskDurations,
  mergeDefined,
  requireTitle,
  resolveGoalColor,
} from '../planning-validation';
import type { TrackColorKey } from '../track-colors';
import { LocalWorkspaceNotFoundError } from '../workspace';

type GoalRow = {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  status: LocalGoalStatus;
  priority: LocalPriority;
  color: TrackColorKey;
  start_date: string | null;
  target_date: string | null;
  created_at: string;
  updated_at: string;
};

type GoalStreakNormRow = {
  goal_id: string;
  effective_week: string;
  weekly_norm: number | null;
};

type AreaRow = {
  id: string;
  workspace_id: string;
  goal_id: string;
  title: string;
  description: string | null;
  weight: number;
  status: LocalAreaStatus;
  created_at: string;
  updated_at: string;
};

type TaskRow = {
  id: string;
  workspace_id: string;
  goal_id: string | null;
  area_id: string | null;
  habit_id: string | null;
  title: string;
  description: string | null;
  task_type: LocalTaskType;
  estimated_minutes: number | null;
  minimum_minutes: number | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  schedule_source: LocalScheduleSource | null;
  status: LocalTaskStatus;
  priority: LocalPriority;
  skip_reason: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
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

type AvailabilityRuleRow = {
  id: string;
  workspace_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  kind: LocalAvailabilityKind;
  source: LocalAvailabilitySource;
  active: number;
  created_at: string;
  updated_at: string;
};

type FixedCommitmentRow = {
  id: string;
  workspace_id: string;
  title: string;
  commitment_date: string | null;
  day_of_week: number | null;
  start_time: string;
  end_time: string;
  source: LocalAvailabilitySource;
  created_at: string;
  updated_at: string;
};

const mapGoal = (row: GoalRow): LocalGoal => ({
  id: row.id,
  workspaceId: row.workspace_id,
  title: row.title,
  description: row.description,
  status: row.status,
  priority: row.priority,
  color: row.color,
  startDate: row.start_date,
  targetDate: row.target_date,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapGoalStreakNorm = (row: GoalStreakNormRow): LocalGoalStreakNorm => ({
  goalId: row.goal_id,
  effectiveWeek: row.effective_week,
  weeklyNorm: row.weekly_norm,
});

const mapArea = (row: AreaRow): LocalArea => ({
  id: row.id,
  workspaceId: row.workspace_id,
  goalId: row.goal_id,
  title: row.title,
  description: row.description,
  weight: row.weight,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapTask = (row: TaskRow): LocalTask => ({
  id: row.id,
  workspaceId: row.workspace_id,
  goalId: row.goal_id,
  areaId: row.area_id,
  habitId: row.habit_id,
  title: row.title,
  description: row.description,
  taskType: row.task_type,
  estimatedMinutes: row.estimated_minutes,
  minimumMinutes: row.minimum_minutes,
  scheduledStart: row.scheduled_start,
  scheduledEnd: row.scheduled_end,
  scheduleSource: row.schedule_source,
  status: row.status,
  priority: row.priority,
  skipReason: row.skip_reason,
  completedAt: row.completed_at,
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

type HabitRevisionRow = {
  id: string;
  workspace_id: string;
  habit_id: string;
  version: number;
  changed_fields: string;
  previous_values: string;
  new_values: string;
  source: LocalHabitRevisionSource;
  created_at: string;
};

const mapHabitRevision = (row: HabitRevisionRow): LocalHabitRevision => ({
  id: row.id,
  workspaceId: row.workspace_id,
  habitId: row.habit_id,
  version: row.version,
  changedFields: JSON.parse(row.changed_fields) as string[],
  previousValues: JSON.parse(row.previous_values) as Record<string, unknown>,
  newValues: JSON.parse(row.new_values) as Record<string, unknown>,
  source: row.source,
  createdAt: row.created_at,
});

const mapAvailabilityRule = (row: AvailabilityRuleRow): LocalAvailabilityRule => ({
  id: row.id,
  workspaceId: row.workspace_id,
  dayOfWeek: row.day_of_week,
  startTime: row.start_time,
  endTime: row.end_time,
  kind: row.kind,
  source: row.source,
  active: row.active === 1,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapFixedCommitment = (row: FixedCommitmentRow): LocalFixedCommitment => ({
  id: row.id,
  workspaceId: row.workspace_id,
  title: row.title,
  date: row.commitment_date,
  dayOfWeek: row.day_of_week,
  startTime: row.start_time,
  endTime: row.end_time,
  source: row.source,
  recurring: row.day_of_week !== null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class SqliteLocalPlanningRepository implements LocalPlanningRepository {
  private readonly idFactory: LocalIdFactory;
  private readonly clock: LocalClock;

  constructor(
    private readonly database: LocalDatabase,
    dependencies: LocalPlanningRepositoryDependencies = {},
  ) {
    this.idFactory = dependencies.idFactory ?? createLocalId;
    this.clock = dependencies.clock ?? utcNow;
  }

  async listGoals(status?: LocalGoalStatus): Promise<LocalGoal[]> {
    const workspaceId = await this.workspaceId();
    const rows = status
      ? await this.database.all<GoalRow>(
          'SELECT * FROM local_goals WHERE workspace_id = ? AND status = ? ORDER BY created_at, id',
          [workspaceId, status],
        )
      : await this.database.all<GoalRow>(
          'SELECT * FROM local_goals WHERE workspace_id = ? ORDER BY created_at, id',
          [workspaceId],
        );
    return rows.map(mapGoal);
  }

  async getGoal(id: string): Promise<LocalGoal | null> {
    const row = await this.database.first<GoalRow>(
      `SELECT goal.* FROM local_goals goal
       JOIN local_workspace workspace ON workspace.id = goal.workspace_id
       WHERE workspace.singleton_key = 1 AND goal.id = ?`,
      [id],
    );
    return row ? mapGoal(row) : null;
  }

  async createGoal(input: CreateLocalGoal): Promise<LocalGoal> {
    assertDateOrder(input.startDate ?? null, input.targetDate ?? null);
    const workspaceId = await this.workspaceId();
    const id = this.idFactory();
    const now = this.clock();
    const activeColors = (
      await this.database.all<{ color: string }>(
        "SELECT color FROM local_goals WHERE workspace_id = ? AND status = 'ACTIVE'",
        [workspaceId],
      )
    ).map((row) => row.color);
    const color = resolveGoalColor(input.color, activeColors);
    await this.database.run(
      `INSERT INTO local_goals (
        id, workspace_id, title, description, status, priority, color,
        start_date, target_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?)`,
      [
        id,
        workspaceId,
        requireTitle(input.title),
        input.description ?? null,
        input.priority ?? 'MEDIUM',
        color,
        input.startDate ?? null,
        input.targetDate ?? null,
        now,
        now,
      ],
    );
    return this.requireGoal(id);
  }

  async updateGoal(id: string, input: UpdateLocalGoal): Promise<LocalGoal> {
    const current = await this.requireGoal(id);
    const updated = mergeDefined<LocalGoal>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    if (input.color !== undefined) updated.color = resolveGoalColor(input.color, []);
    updated.updatedAt = this.clock();
    assertDateOrder(updated.startDate, updated.targetDate);
    await this.database.run(
      `UPDATE local_goals SET title = ?, description = ?, status = ?, priority = ?, color = ?,
       start_date = ?, target_date = ?, updated_at = ? WHERE id = ? AND workspace_id = ?`,
      [
        updated.title,
        updated.description,
        updated.status,
        updated.priority,
        updated.color,
        updated.startDate,
        updated.targetDate,
        updated.updatedAt,
        id,
        updated.workspaceId,
      ],
    );
    return this.requireGoal(id);
  }

  async listGoalStreakNorms(goalId?: string): Promise<LocalGoalStreakNorm[]> {
    const workspaceId = await this.workspaceId();
    const rows = goalId
      ? await this.database.all<GoalStreakNormRow>(
          `SELECT norm.goal_id, norm.effective_week, norm.weekly_norm
           FROM local_goal_streak_norms norm
           JOIN local_goals goal ON goal.id = norm.goal_id
           WHERE goal.workspace_id = ? AND norm.goal_id = ?
           ORDER BY norm.goal_id, norm.effective_week`,
          [workspaceId, goalId],
        )
      : await this.database.all<GoalStreakNormRow>(
          `SELECT norm.goal_id, norm.effective_week, norm.weekly_norm
           FROM local_goal_streak_norms norm
           JOIN local_goals goal ON goal.id = norm.goal_id
           WHERE goal.workspace_id = ?
           ORDER BY norm.goal_id, norm.effective_week`,
          [workspaceId],
        );
    return rows.map(mapGoalStreakNorm);
  }

  async setGoalStreakNorm(
    goalId: string,
    effectiveWeek: string,
    weeklyNorm: number | null,
  ): Promise<LocalGoalStreakNorm> {
    await this.requireGoal(goalId);
    assertGoalStreakNorm({ effectiveWeek, weeklyNorm });
    await this.database.run(
      `INSERT INTO local_goal_streak_norms (goal_id, effective_week, weekly_norm)
       VALUES (?, ?, ?)
       ON CONFLICT(goal_id, effective_week) DO UPDATE SET weekly_norm = excluded.weekly_norm`,
      [goalId, effectiveWeek, weeklyNorm],
    );
    return { goalId, effectiveWeek, weeklyNorm };
  }

  async replaceGoalStreakNormsFrom(
    goalId: string,
    fromWeek: string,
    entries: readonly LocalGoalStreakNormEntry[],
  ): Promise<LocalGoalStreakNorm[]> {
    await this.requireGoal(goalId);
    assertGoalStreakNormBatch(fromWeek, entries);
    await this.database.transaction(async (transaction) => {
      await transaction.run(
        'DELETE FROM local_goal_streak_norms WHERE goal_id = ? AND effective_week >= ?',
        [goalId, fromWeek],
      );
      for (const entry of entries) {
        await transaction.run(
          'INSERT INTO local_goal_streak_norms (goal_id, effective_week, weekly_norm) VALUES (?, ?, ?)',
          [goalId, entry.effectiveWeek, entry.weeklyNorm],
        );
      }
    });
    return this.listGoalStreakNorms(goalId);
  }

  async listAreas(goalId?: string): Promise<LocalArea[]> {
    const workspaceId = await this.workspaceId();
    const rows = goalId
      ? await this.database.all<AreaRow>(
          'SELECT * FROM local_areas WHERE workspace_id = ? AND goal_id = ? ORDER BY created_at, id',
          [workspaceId, goalId],
        )
      : await this.database.all<AreaRow>(
          'SELECT * FROM local_areas WHERE workspace_id = ? ORDER BY created_at, id',
          [workspaceId],
        );
    return rows.map(mapArea);
  }

  async getArea(id: string): Promise<LocalArea | null> {
    const row = await this.database.first<AreaRow>(
      `SELECT area.* FROM local_areas area
       JOIN local_workspace workspace ON workspace.id = area.workspace_id
       WHERE workspace.singleton_key = 1 AND area.id = ?`,
      [id],
    );
    return row ? mapArea(row) : null;
  }

  async createArea(input: CreateLocalArea): Promise<LocalArea> {
    const goal = await this.requireGoal(input.goalId);
    const weight = input.weight ?? 1;
    if (!Number.isInteger(weight) || weight <= 0) {
      throw new InvalidLocalPlanningDataError('Area weight must be a positive integer.');
    }
    const id = this.idFactory();
    const now = this.clock();
    await this.database.run(
      `INSERT INTO local_areas (
        id, workspace_id, goal_id, title, description, weight, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
      [
        id,
        goal.workspaceId,
        goal.id,
        requireTitle(input.title),
        input.description ?? null,
        weight,
        now,
        now,
      ],
    );
    return this.requireArea(id);
  }

  async updateArea(id: string, input: UpdateLocalArea): Promise<LocalArea> {
    const current = await this.requireArea(id);
    const updated = mergeDefined<LocalArea>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    if (!Number.isInteger(updated.weight) || updated.weight <= 0) {
      throw new InvalidLocalPlanningDataError('Area weight must be a positive integer.');
    }
    updated.updatedAt = this.clock();
    await this.database.run(
      `UPDATE local_areas SET title = ?, description = ?, weight = ?, status = ?, updated_at = ?
       WHERE id = ? AND workspace_id = ?`,
      [
        updated.title,
        updated.description,
        updated.weight,
        updated.status,
        updated.updatedAt,
        id,
        updated.workspaceId,
      ],
    );
    return this.requireArea(id);
  }

  async listTasks(filter: LocalTaskFilter = {}): Promise<LocalTask[]> {
    const conditions = ['workspace_id = ?'];
    const parameters: LocalSqlValue[] = [await this.workspaceId()];
    if (filter.goalId !== undefined) {
      conditions.push(filter.goalId === null ? 'goal_id IS NULL' : 'goal_id = ?');
      if (filter.goalId !== null) parameters.push(filter.goalId);
    }
    if (filter.areaId !== undefined) {
      conditions.push(filter.areaId === null ? 'area_id IS NULL' : 'area_id = ?');
      if (filter.areaId !== null) parameters.push(filter.areaId);
    }
    if (filter.habitId !== undefined) {
      conditions.push(filter.habitId === null ? 'habit_id IS NULL' : 'habit_id = ?');
      if (filter.habitId !== null) parameters.push(filter.habitId);
    }
    if (filter.status) {
      conditions.push('status = ?');
      parameters.push(filter.status);
    }
    const rows = await this.database.all<TaskRow>(
      `SELECT * FROM local_tasks WHERE ${conditions.join(' AND ')} ORDER BY created_at, id`,
      parameters,
    );
    return rows.map(mapTask);
  }

  async getTask(id: string): Promise<LocalTask | null> {
    const row = await this.database.first<TaskRow>(
      `SELECT task.* FROM local_tasks task
       JOIN local_workspace workspace ON workspace.id = task.workspace_id
       WHERE workspace.singleton_key = 1 AND task.id = ?`,
      [id],
    );
    return row ? mapTask(row) : null;
  }

  async createTask(input: CreateLocalTask): Promise<LocalTask> {
    return (await this.createTasks([input]))[0]!;
  }

  async createTasks(inputs: readonly CreateLocalTask[]): Promise<LocalTask[]> {
    const goalIds: (string | null)[] = [];
    for (const input of inputs) {
      requireTitle(input.title);
      assertTaskDurations(input);
      assertScheduleOrder(input.scheduledStart ?? null, input.scheduledEnd ?? null);
      goalIds.push(
        await this.validateTaskLinks(input.goalId ?? null, input.areaId ?? null, input.habitId ?? null),
      );
    }

    const workspaceId = await this.workspaceId();
    const tasks = inputs.map((input, index): LocalTask => {
      const now = this.clock();
      return {
        id: this.idFactory(),
        workspaceId,
        goalId: goalIds[index] ?? null,
        areaId: input.areaId ?? null,
        habitId: input.habitId ?? null,
        title: requireTitle(input.title),
        description: input.description ?? null,
        taskType: input.taskType ?? 'DEEP_WORK',
        estimatedMinutes: input.estimatedMinutes ?? null,
        minimumMinutes: input.minimumMinutes ?? null,
        scheduledStart: input.scheduledStart ?? null,
        scheduledEnd: input.scheduledEnd ?? null,
        scheduleSource: input.scheduleSource ?? null,
        status: 'TODO',
        priority: input.priority ?? 'MEDIUM',
        skipReason: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
    });
    await this.database.transaction(async (transaction) => {
      for (const task of tasks) await this.insertTask(transaction, task);
    });
    return tasks.map((task) => ({ ...task }));
  }

  async updateTask(id: string, input: UpdateLocalTask): Promise<LocalTask> {
    const current = await this.requireTask(id);
    const updated = mergeDefined<LocalTask>(current, input);
    const now = this.clock();
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    applyTaskStatusSemantics(current, updated, input, now);
    if (updated.scheduledStart === null && updated.scheduledEnd === null) {
      updated.scheduleSource = null;
    }
    updated.updatedAt = now;
    const links = taskLinkUpdate(current, updated, input);
    if (links.dropAreaOfOtherGoal && updated.areaId) {
      const area = await this.requireArea(updated.areaId);
      if (area.goalId !== updated.goalId) updated.areaId = null;
    }
    updated.goalId = await this.validateTaskLinks(
      links.goalId,
      updated.areaId,
      updated.habitId,
      input.goalId === undefined,
    );
    this.validateTask(updated);
    await this.updateTaskRow(updated);
    return this.requireTask(id);
  }

  async listHabits(filter: LocalHabitFilter = {}): Promise<LocalHabit[]> {
    const conditions = ['workspace_id = ?'];
    const parameters: LocalSqlValue[] = [await this.workspaceId()];
    if (filter.goalId !== undefined) {
      conditions.push(filter.goalId === null ? 'goal_id IS NULL' : 'goal_id = ?');
      if (filter.goalId !== null) parameters.push(filter.goalId);
    }
    if (filter.areaId !== undefined) {
      conditions.push(filter.areaId === null ? 'area_id IS NULL' : 'area_id = ?');
      if (filter.areaId !== null) parameters.push(filter.areaId);
    }
    if (filter.active !== undefined) {
      conditions.push('active = ?');
      parameters.push(filter.active ? 1 : 0);
    }
    const rows = await this.database.all<HabitRow>(
      `SELECT * FROM local_habits WHERE ${conditions.join(' AND ')} ORDER BY created_at, id`,
      parameters,
    );
    return rows.map(mapHabit);
  }

  async getHabit(id: string): Promise<LocalHabit | null> {
    const row = await this.database.first<HabitRow>(
      `SELECT habit.* FROM local_habits habit
       JOIN local_workspace workspace ON workspace.id = habit.workspace_id
       WHERE workspace.singleton_key = 1 AND habit.id = ?`,
      [id],
    );
    return row ? mapHabit(row) : null;
  }

  async createHabit(input: CreateLocalHabit): Promise<LocalHabit> {
    const workspaceId = await this.workspaceId();
    const goalId = await this.validateHabitLinks(input.goalId ?? null, input.areaId ?? null);
    const now = this.clock();
    const habit: LocalHabit = {
      id: this.idFactory(),
      workspaceId,
      goalId,
      areaId: input.areaId ?? null,
      title: requireTitle(input.title),
      description: input.description ?? null,
      measurementType: input.measurementType,
      frequencyType: input.frequencyType,
      frequencyConfig: input.frequencyConfig ?? null,
      normalTarget: input.normalTarget ?? null,
      minimumTarget: input.minimumTarget ?? null,
      targetUnit: input.targetUnit ?? null,
      preferredTimeWindows: input.preferredTimeWindows ?? '[]',
      avoidTimeWindows: input.avoidTimeWindows ?? '[]',
      priority: input.priority ?? 'MEDIUM',
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    assertHabitTargets(habit);
    await this.insertHabit(habit);
    return this.requireHabit(habit.id);
  }

  async updateHabit(
    id: string,
    input: UpdateLocalHabit,
    source: LocalHabitRevisionSource = 'USER_UI',
  ): Promise<LocalHabit> {
    const current = await this.requireHabit(id);
    const updated = mergeDefined<LocalHabit>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    updated.updatedAt = this.clock();
    const links = taskLinkUpdate(current, updated, input);
    if (links.dropAreaOfOtherGoal && updated.areaId) {
      const area = await this.requireArea(updated.areaId);
      if (area.goalId !== updated.goalId) updated.areaId = null;
    }
    updated.goalId = await this.validateHabitLinks(links.goalId, updated.areaId);
    assertHabitTargets(updated);
    const diff = diffHabit(current, updated);
    if (diff.changedFields.length === 0) return current;

    await this.database.transaction(async (transaction) => {
      await this.updateHabitRow(transaction, updated);
      const latest = await transaction.first<{ version: number | null }>(
        'SELECT MAX(version) AS version FROM local_habit_revisions WHERE habit_id = ?',
        [id],
      );
      await transaction.run(
        `INSERT INTO local_habit_revisions (
          id, workspace_id, habit_id, version, changed_fields, previous_values,
          new_values, source, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          this.idFactory(),
          updated.workspaceId,
          id,
          (latest?.version ?? 0) + 1,
          JSON.stringify(diff.changedFields),
          JSON.stringify(diff.previousValues),
          JSON.stringify(diff.newValues),
          source,
          updated.updatedAt,
        ],
      );
    });
    return this.requireHabit(id);
  }

  async listHabitRevisions(habitId: string): Promise<LocalHabitRevision[]> {
    await this.requireHabit(habitId);
    const rows = await this.database.all<HabitRevisionRow>(
      'SELECT * FROM local_habit_revisions WHERE habit_id = ? ORDER BY version',
      [habitId],
    );
    return rows.map(mapHabitRevision);
  }

  async listAvailabilityRules(active?: boolean): Promise<LocalAvailabilityRule[]> {
    const workspaceId = await this.workspaceId();
    const rows = active === undefined
      ? await this.database.all<AvailabilityRuleRow>(
          'SELECT * FROM local_availability_rules WHERE workspace_id = ? ORDER BY day_of_week, start_time, id',
          [workspaceId],
        )
      : await this.database.all<AvailabilityRuleRow>(
          `SELECT * FROM local_availability_rules
           WHERE workspace_id = ? AND active = ? ORDER BY day_of_week, start_time, id`,
          [workspaceId, active ? 1 : 0],
        );
    return rows.map(mapAvailabilityRule);
  }

  async createAvailabilityRule(
    input: CreateLocalAvailabilityRule,
  ): Promise<LocalAvailabilityRule> {
    return (
      await this.createAvailabilityBatch({ availabilityRules: [input], fixedCommitments: [] })
    ).availabilityRules[0]!;
  }

  async createAvailabilityBatch(
    input: CreateLocalAvailabilityBatch,
  ): Promise<CreatedLocalAvailabilityBatch> {
    input.availabilityRules.forEach(assertAvailabilityRule);
    input.fixedCommitments.forEach((commitment) => {
      assertFixedCommitment({
        ...commitment,
        date: commitment.date ?? null,
        dayOfWeek: commitment.dayOfWeek ?? null,
      });
      requireTitle(commitment.title);
    });

    const workspaceId = await this.workspaceId();
    const availabilityRules = input.availabilityRules.map((ruleInput): LocalAvailabilityRule => {
      const now = this.clock();
      return {
        id: this.idFactory(),
        workspaceId,
        dayOfWeek: ruleInput.dayOfWeek,
        startTime: ruleInput.startTime,
        endTime: ruleInput.endTime,
        kind: ruleInput.kind,
        source: ruleInput.source ?? 'MANUAL',
        active: true,
        createdAt: now,
        updatedAt: now,
      };
    });
    const fixedCommitments = input.fixedCommitments.map(
      (commitmentInput): LocalFixedCommitment => {
        const now = this.clock();
        const date = commitmentInput.date ?? null;
        const dayOfWeek = commitmentInput.dayOfWeek ?? null;
        return {
          id: this.idFactory(),
          workspaceId,
          title: requireTitle(commitmentInput.title),
          date,
          dayOfWeek,
          startTime: commitmentInput.startTime,
          endTime: commitmentInput.endTime,
          source: commitmentInput.source ?? 'MANUAL',
          recurring: dayOfWeek !== null,
          createdAt: now,
          updatedAt: now,
        };
      },
    );

    await this.database.transaction(async (transaction) => {
      for (const rule of availabilityRules) {
        await this.insertAvailabilityRule(transaction, rule);
      }
      for (const commitment of fixedCommitments) {
        await this.insertFixedCommitment(transaction, commitment);
      }
    });
    return {
      availabilityRules: availabilityRules.map((rule) => ({ ...rule })),
      fixedCommitments: fixedCommitments.map((commitment) => ({ ...commitment })),
    };
  }

  async updateAvailabilityRule(
    id: string,
    input: UpdateLocalAvailabilityRule,
  ): Promise<LocalAvailabilityRule> {
    const current = await this.requireAvailabilityRule(id);
    const updated = mergeDefined<LocalAvailabilityRule>(current, input);
    updated.updatedAt = this.clock();
    assertAvailabilityRule(updated);
    await this.database.run(
      `UPDATE local_availability_rules SET day_of_week = ?, start_time = ?, end_time = ?,
       kind = ?, source = ?, active = ?, updated_at = ? WHERE id = ? AND workspace_id = ?`,
      [
        updated.dayOfWeek,
        updated.startTime,
        updated.endTime,
        updated.kind,
        updated.source,
        updated.active ? 1 : 0,
        updated.updatedAt,
        id,
        updated.workspaceId,
      ],
    );
    return this.requireAvailabilityRule(id);
  }

  async listFixedCommitments(): Promise<LocalFixedCommitment[]> {
    const rows = await this.database.all<FixedCommitmentRow>(
      `SELECT commitment.* FROM local_fixed_commitments commitment
       JOIN local_workspace workspace ON workspace.id = commitment.workspace_id
       WHERE workspace.singleton_key = 1
       ORDER BY commitment.commitment_date, commitment.day_of_week, commitment.start_time, commitment.id`,
    );
    return rows.map(mapFixedCommitment);
  }

  async createFixedCommitment(
    input: CreateLocalFixedCommitment,
  ): Promise<LocalFixedCommitment> {
    return (
      await this.createAvailabilityBatch({ availabilityRules: [], fixedCommitments: [input] })
    ).fixedCommitments[0]!;
  }

  async updateFixedCommitment(
    id: string,
    input: UpdateLocalFixedCommitment,
  ): Promise<LocalFixedCommitment> {
    const current = await this.requireFixedCommitment(id);
    const updated = mergeDefined<LocalFixedCommitment>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    updated.recurring = updated.dayOfWeek !== null;
    updated.updatedAt = this.clock();
    assertFixedCommitment(updated);
    await this.database.run(
      `UPDATE local_fixed_commitments SET title = ?, commitment_date = ?, day_of_week = ?,
       start_time = ?, end_time = ?, source = ?, updated_at = ?
       WHERE id = ? AND workspace_id = ?`,
      [
        updated.title,
        updated.date,
        updated.dayOfWeek,
        updated.startTime,
        updated.endTime,
        updated.source,
        updated.updatedAt,
        id,
        updated.workspaceId,
      ],
    );
    return this.requireFixedCommitment(id);
  }

  async deleteFixedCommitment(id: string): Promise<void> {
    const workspaceId = await this.workspaceId();
    const result = await this.database.run(
      'DELETE FROM local_fixed_commitments WHERE id = ? AND workspace_id = ?',
      [id, workspaceId],
    );
    if (result.changes === 0) {
      throw new LocalPlanningEntityNotFoundError('Fixed commitment', id);
    }
  }

  private async workspaceId(): Promise<string> {
    const row = await this.database.first<{ id: string }>(
      'SELECT id FROM local_workspace WHERE singleton_key = 1',
    );
    if (!row) throw new LocalWorkspaceNotFoundError();
    return row.id;
  }

  private async requireGoal(id: string): Promise<LocalGoal> {
    const goal = await this.getGoal(id);
    if (!goal) throw new LocalPlanningEntityNotFoundError('Goal', id);
    return goal;
  }

  private async requireArea(id: string): Promise<LocalArea> {
    const area = await this.getArea(id);
    if (!area) throw new LocalPlanningEntityNotFoundError('Area', id);
    return area;
  }

  private async requireTask(id: string): Promise<LocalTask> {
    const task = await this.getTask(id);
    if (!task) throw new LocalPlanningEntityNotFoundError('Task', id);
    return task;
  }

  private async requireHabit(id: string): Promise<LocalHabit> {
    const habit = await this.getHabit(id);
    if (!habit) throw new LocalPlanningEntityNotFoundError('Habit', id);
    return habit;
  }

  private async requireAvailabilityRule(id: string): Promise<LocalAvailabilityRule> {
    const row = await this.database.first<AvailabilityRuleRow>(
      `SELECT rule.* FROM local_availability_rules rule
       JOIN local_workspace workspace ON workspace.id = rule.workspace_id
       WHERE workspace.singleton_key = 1 AND rule.id = ?`,
      [id],
    );
    if (!row) throw new LocalPlanningEntityNotFoundError('Availability rule', id);
    return mapAvailabilityRule(row);
  }

  private async requireFixedCommitment(id: string): Promise<LocalFixedCommitment> {
    const row = await this.database.first<FixedCommitmentRow>(
      `SELECT commitment.* FROM local_fixed_commitments commitment
       JOIN local_workspace workspace ON workspace.id = commitment.workspace_id
       WHERE workspace.singleton_key = 1 AND commitment.id = ?`,
      [id],
    );
    if (!row) throw new LocalPlanningEntityNotFoundError('Fixed commitment', id);
    return mapFixedCommitment(row);
  }

  /** Validates task links and returns the track the task belongs to. */
  private async validateTaskLinks(
    goalId: string | null,
    areaId: string | null,
    habitId: string | null,
    inheritHabitGoal = true,
  ): Promise<string | null> {
    const goal = goalId ? await this.requireGoal(goalId) : null;
    const area = areaId ? await this.requireArea(areaId) : null;
    const habit = habitId ? await this.requireHabit(habitId) : null;
    return resolveTaskGoalId(goal, area, inheritHabitGoal ? habit : null);
  }

  /** Validates habit links and returns its track: explicit, else the legacy area's. */
  private async validateHabitLinks(goalId: string | null, areaId: string | null): Promise<string | null> {
    const goal = goalId ? await this.requireGoal(goalId) : null;
    const area = areaId ? await this.requireArea(areaId) : null;
    if (goal && area && area.goalId !== goal.id) {
      throw new InvalidLocalPlanningDataError('Habit area must belong to its goal.');
    }
    return goal?.id ?? area?.goalId ?? null;
  }

  private validateTask(task: LocalTask): void {
    assertTaskDurations(task);
    assertScheduleOrder(task.scheduledStart, task.scheduledEnd);
  }

  private async insertTask(executor: LocalSqlExecutor, task: LocalTask): Promise<void> {
    await executor.run(
      `INSERT INTO local_tasks (
        id, workspace_id, goal_id, area_id, habit_id, title, description, task_type,
        estimated_minutes, minimum_minutes, scheduled_start, scheduled_end,
        schedule_source, status, priority, skip_reason, completed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      this.taskParameters(task),
    );
  }

  private async insertAvailabilityRule(
    executor: LocalSqlExecutor,
    rule: LocalAvailabilityRule,
  ): Promise<void> {
    await executor.run(
      `INSERT INTO local_availability_rules (
        id, workspace_id, day_of_week, start_time, end_time, kind, source,
        active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rule.id,
        rule.workspaceId,
        rule.dayOfWeek,
        rule.startTime,
        rule.endTime,
        rule.kind,
        rule.source,
        rule.active ? 1 : 0,
        rule.createdAt,
        rule.updatedAt,
      ],
    );
  }

  private async insertFixedCommitment(
    executor: LocalSqlExecutor,
    commitment: LocalFixedCommitment,
  ): Promise<void> {
    await executor.run(
      `INSERT INTO local_fixed_commitments (
        id, workspace_id, title, commitment_date, day_of_week, start_time,
        end_time, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        commitment.id,
        commitment.workspaceId,
        commitment.title,
        commitment.date,
        commitment.dayOfWeek,
        commitment.startTime,
        commitment.endTime,
        commitment.source,
        commitment.createdAt,
        commitment.updatedAt,
      ],
    );
  }

  private async updateTaskRow(task: LocalTask): Promise<void> {
    await this.database.run(
      `UPDATE local_tasks SET goal_id = ?, area_id = ?, habit_id = ?, title = ?, description = ?,
       task_type = ?, estimated_minutes = ?, minimum_minutes = ?, scheduled_start = ?,
       scheduled_end = ?, schedule_source = ?, status = ?, priority = ?, skip_reason = ?,
       completed_at = ?, updated_at = ? WHERE id = ? AND workspace_id = ?`,
      [
        task.goalId,
        task.areaId,
        task.habitId,
        task.title,
        task.description,
        task.taskType,
        task.estimatedMinutes,
        task.minimumMinutes,
        task.scheduledStart,
        task.scheduledEnd,
        task.scheduleSource,
        task.status,
        task.priority,
        task.skipReason,
        task.completedAt,
        task.updatedAt,
        task.id,
        task.workspaceId,
      ],
    );
  }

  private taskParameters(task: LocalTask): LocalSqlValue[] {
    return [
      task.id,
      task.workspaceId,
      task.goalId,
      task.areaId,
      task.habitId,
      task.title,
      task.description,
      task.taskType,
      task.estimatedMinutes,
      task.minimumMinutes,
      task.scheduledStart,
      task.scheduledEnd,
      task.scheduleSource,
      task.status,
      task.priority,
      task.skipReason,
      task.completedAt,
      task.createdAt,
      task.updatedAt,
    ];
  }

  private async insertHabit(habit: LocalHabit): Promise<void> {
    await this.database.run(
      `INSERT INTO local_habits (
        id, workspace_id, goal_id, area_id, title, description, measurement_type,
        frequency_type, frequency_config, normal_target, minimum_target, target_unit,
        preferred_time_windows, avoid_time_windows, priority, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      this.habitParameters(habit),
    );
  }

  private async updateHabitRow(executor: LocalSqlExecutor, habit: LocalHabit): Promise<void> {
    await executor.run(
      `UPDATE local_habits SET goal_id = ?, area_id = ?, title = ?, description = ?,
       measurement_type = ?, frequency_type = ?, frequency_config = ?, normal_target = ?,
       minimum_target = ?, target_unit = ?, preferred_time_windows = ?,
       avoid_time_windows = ?, priority = ?, active = ?, updated_at = ?
       WHERE id = ? AND workspace_id = ?`,
      [
        habit.goalId,
        habit.areaId,
        habit.title,
        habit.description,
        habit.measurementType,
        habit.frequencyType,
        habit.frequencyConfig,
        habit.normalTarget,
        habit.minimumTarget,
        habit.targetUnit,
        habit.preferredTimeWindows,
        habit.avoidTimeWindows,
        habit.priority,
        habit.active ? 1 : 0,
        habit.updatedAt,
        habit.id,
        habit.workspaceId,
      ],
    );
  }

  private habitParameters(habit: LocalHabit): LocalSqlValue[] {
    return [
      habit.id,
      habit.workspaceId,
      habit.goalId,
      habit.areaId,
      habit.title,
      habit.description,
      habit.measurementType,
      habit.frequencyType,
      habit.frequencyConfig,
      habit.normalTarget,
      habit.minimumTarget,
      habit.targetUnit,
      habit.preferredTimeWindows,
      habit.avoidTimeWindows,
      habit.priority,
      habit.active ? 1 : 0,
      habit.createdAt,
      habit.updatedAt,
    ];
  }
}
