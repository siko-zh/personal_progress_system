import { createLocalId, type LocalClock, type LocalIdFactory, utcNow } from './id';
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
  type LocalAvailabilityRule,
  type LocalFixedCommitment,
  type LocalGoal,
  type LocalGoalStatus,
  type LocalGoalStreakNorm,
  type LocalGoalStreakNormEntry,
  type LocalHabit,
  type LocalHabitFilter,
  type LocalPlanningRepository,
  type LocalPlanningRepositoryDependencies,
  type LocalTask,
  type LocalTaskFilter,
  type UpdateLocalArea,
  type UpdateLocalAvailabilityRule,
  type UpdateLocalFixedCommitment,
  type UpdateLocalGoal,
  type UpdateLocalHabit,
  type UpdateLocalTask,
} from './planning';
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
} from './planning-validation';

function copy<T extends object>(value: T): T {
  return { ...value };
}

function sorted<T extends { createdAt: string; id: string }>(values: Iterable<T>): T[] {
  return [...values]
    .sort((left, right) =>
      left.createdAt === right.createdAt
        ? left.id.localeCompare(right.id)
        : left.createdAt.localeCompare(right.createdAt),
    )
    .map(copy);
}

export class InMemoryLocalPlanningRepository implements LocalPlanningRepository {
  private readonly goals = new Map<string, LocalGoal>();
  private readonly goalStreakNorms = new Map<string, LocalGoalStreakNorm>();
  private readonly areas = new Map<string, LocalArea>();
  private readonly tasks = new Map<string, LocalTask>();
  private readonly habits = new Map<string, LocalHabit>();
  private readonly availabilityRules = new Map<string, LocalAvailabilityRule>();
  private readonly fixedCommitments = new Map<string, LocalFixedCommitment>();
  private readonly habitRevisions: LocalHabitRevision[] = [];
  private readonly idFactory: LocalIdFactory;
  private readonly clock: LocalClock;

  constructor(
    private readonly workspaceId: string,
    dependencies: LocalPlanningRepositoryDependencies = {},
  ) {
    this.idFactory = dependencies.idFactory ?? createLocalId;
    this.clock = dependencies.clock ?? utcNow;
  }

  async listGoals(status?: LocalGoalStatus): Promise<LocalGoal[]> {
    return sorted([...this.goals.values()].filter((goal) => !status || goal.status === status));
  }

  async getGoal(id: string): Promise<LocalGoal | null> {
    const goal = this.goals.get(id);
    return goal ? copy(goal) : null;
  }

  async createGoal(input: CreateLocalGoal): Promise<LocalGoal> {
    const now = this.clock();
    assertDateOrder(input.startDate ?? null, input.targetDate ?? null);
    const goal: LocalGoal = {
      id: this.idFactory(),
      workspaceId: this.workspaceId,
      title: requireTitle(input.title),
      description: input.description ?? null,
      status: 'ACTIVE',
      priority: input.priority ?? 'MEDIUM',
      color: resolveGoalColor(
        input.color,
        [...this.goals.values()].filter((goal) => goal.status === 'ACTIVE').map((goal) => goal.color),
      ),
      startDate: input.startDate ?? null,
      targetDate: input.targetDate ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.goals.set(goal.id, goal);
    return copy(goal);
  }

  async updateGoal(id: string, input: UpdateLocalGoal): Promise<LocalGoal> {
    const current = this.require(this.goals, 'Goal', id);
    const updated = mergeDefined<LocalGoal>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    if (input.color !== undefined) updated.color = resolveGoalColor(input.color, []);
    updated.updatedAt = this.clock();
    assertDateOrder(updated.startDate, updated.targetDate);
    this.goals.set(id, updated);
    return copy(updated);
  }

  async listGoalStreakNorms(goalId?: string): Promise<LocalGoalStreakNorm[]> {
    return [...this.goalStreakNorms.values()]
      .filter((entry) => !goalId || entry.goalId === goalId)
      .sort((left, right) =>
        left.goalId === right.goalId
          ? left.effectiveWeek.localeCompare(right.effectiveWeek)
          : left.goalId.localeCompare(right.goalId),
      )
      .map(copy);
  }

  async setGoalStreakNorm(
    goalId: string,
    effectiveWeek: string,
    weeklyNorm: number | null,
  ): Promise<LocalGoalStreakNorm> {
    this.require(this.goals, 'Goal', goalId);
    assertGoalStreakNorm({ effectiveWeek, weeklyNorm });
    const record: LocalGoalStreakNorm = { goalId, effectiveWeek, weeklyNorm };
    this.goalStreakNorms.set(`${goalId}:${effectiveWeek}`, record);
    return copy(record);
  }

  async replaceGoalStreakNormsFrom(
    goalId: string,
    fromWeek: string,
    entries: readonly LocalGoalStreakNormEntry[],
  ): Promise<LocalGoalStreakNorm[]> {
    this.require(this.goals, 'Goal', goalId);
    assertGoalStreakNormBatch(fromWeek, entries);
    for (const [key, existing] of this.goalStreakNorms.entries()) {
      if (existing.goalId === goalId && existing.effectiveWeek >= fromWeek) {
        this.goalStreakNorms.delete(key);
      }
    }
    for (const entry of entries) {
      this.goalStreakNorms.set(`${goalId}:${entry.effectiveWeek}`, {
        goalId,
        effectiveWeek: entry.effectiveWeek,
        weeklyNorm: entry.weeklyNorm,
      });
    }
    return this.listGoalStreakNorms(goalId);
  }

  async listAreas(goalId?: string): Promise<LocalArea[]> {
    return sorted([...this.areas.values()].filter((area) => !goalId || area.goalId === goalId));
  }

  async getArea(id: string): Promise<LocalArea | null> {
    const area = this.areas.get(id);
    return area ? copy(area) : null;
  }

  async createArea(input: CreateLocalArea): Promise<LocalArea> {
    this.require(this.goals, 'Goal', input.goalId);
    if ((input.weight ?? 1) <= 0) {
      throw new InvalidLocalPlanningDataError('Area weight must be positive.');
    }
    const now = this.clock();
    const area: LocalArea = {
      id: this.idFactory(),
      workspaceId: this.workspaceId,
      goalId: input.goalId,
      title: requireTitle(input.title),
      description: input.description ?? null,
      weight: input.weight ?? 1,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    this.areas.set(area.id, area);
    return copy(area);
  }

  async updateArea(id: string, input: UpdateLocalArea): Promise<LocalArea> {
    const current = this.require(this.areas, 'Area', id);
    const updated = mergeDefined<LocalArea>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    if (updated.weight <= 0) {
      throw new InvalidLocalPlanningDataError('Area weight must be positive.');
    }
    updated.updatedAt = this.clock();
    this.areas.set(id, updated);
    return copy(updated);
  }

  async listTasks(filter: LocalTaskFilter = {}): Promise<LocalTask[]> {
    return sorted(
      [...this.tasks.values()].filter(
        (task) =>
          (filter.goalId === undefined || task.goalId === filter.goalId) &&
          (filter.areaId === undefined || task.areaId === filter.areaId) &&
          (filter.habitId === undefined || task.habitId === filter.habitId) &&
          (!filter.status || task.status === filter.status),
      ),
    );
  }

  async getTask(id: string): Promise<LocalTask | null> {
    const task = this.tasks.get(id);
    return task ? copy(task) : null;
  }

  async createTask(input: CreateLocalTask): Promise<LocalTask> {
    return (await this.createTasks([input]))[0]!;
  }

  async createTasks(inputs: readonly CreateLocalTask[]): Promise<LocalTask[]> {
    const goalIds = inputs.map((input) => {
      const goalId = this.validateTaskLinks(
        input.goalId ?? null,
        input.areaId ?? null,
        input.habitId ?? null,
      );
      requireTitle(input.title);
      assertTaskDurations(input);
      assertScheduleOrder(input.scheduledStart ?? null, input.scheduledEnd ?? null);
      return goalId;
    });

    const tasks = inputs.map((input, index): LocalTask => {
      const now = this.clock();
      return {
        id: this.idFactory(),
        workspaceId: this.workspaceId,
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
    tasks.forEach((task) => this.tasks.set(task.id, task));
    return tasks.map(copy);
  }

  async updateTask(id: string, input: UpdateLocalTask): Promise<LocalTask> {
    const current = this.require(this.tasks, 'Task', id);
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
      const area = this.require(this.areas, 'Area', updated.areaId);
      if (area.goalId !== updated.goalId) updated.areaId = null;
    }
    updated.goalId = this.validateTaskLinks(
      links.goalId,
      updated.areaId,
      updated.habitId,
      input.goalId === undefined,
    );
    this.validateTask(updated);
    this.tasks.set(id, updated);
    return copy(updated);
  }

  async listHabits(filter: LocalHabitFilter = {}): Promise<LocalHabit[]> {
    return sorted(
      [...this.habits.values()].filter(
        (habit) =>
          (filter.goalId === undefined || habit.goalId === filter.goalId) &&
          (filter.areaId === undefined || habit.areaId === filter.areaId) &&
          (filter.active === undefined || habit.active === filter.active),
      ),
    );
  }

  async getHabit(id: string): Promise<LocalHabit | null> {
    const habit = this.habits.get(id);
    return habit ? copy(habit) : null;
  }

  async createHabit(input: CreateLocalHabit): Promise<LocalHabit> {
    const goalId = this.validateHabitLinks(input.goalId ?? null, input.areaId ?? null);
    const now = this.clock();
    const habit: LocalHabit = {
      id: this.idFactory(),
      workspaceId: this.workspaceId,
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
    this.habits.set(habit.id, habit);
    return copy(habit);
  }

  async updateHabit(
    id: string,
    input: UpdateLocalHabit,
    source: LocalHabitRevisionSource = 'USER_UI',
  ): Promise<LocalHabit> {
    const current = this.require(this.habits, 'Habit', id);
    const updated = mergeDefined<LocalHabit>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    updated.updatedAt = this.clock();
    const links = taskLinkUpdate(current, updated, input);
    if (links.dropAreaOfOtherGoal && updated.areaId) {
      const area = this.require(this.areas, 'Area', updated.areaId);
      if (area.goalId !== updated.goalId) updated.areaId = null;
    }
    updated.goalId = this.validateHabitLinks(links.goalId, updated.areaId);
    assertHabitTargets(updated);
    const diff = diffHabit(current, updated);
    if (diff.changedFields.length === 0) return copy(current);
    this.habits.set(id, updated);
    this.habitRevisions.push({
      id: this.idFactory(),
      workspaceId: this.workspaceId,
      habitId: id,
      version: this.habitRevisions.filter((revision) => revision.habitId === id).length + 1,
      ...diff,
      source,
      createdAt: updated.updatedAt,
    });
    return copy(updated);
  }

  async listHabitRevisions(habitId: string): Promise<LocalHabitRevision[]> {
    this.require(this.habits, 'Habit', habitId);
    return this.habitRevisions
      .filter((revision) => revision.habitId === habitId)
      .map((revision) => ({ ...revision, changedFields: [...revision.changedFields] }));
  }

  async listAvailabilityRules(active?: boolean): Promise<LocalAvailabilityRule[]> {
    return sorted(
      [...this.availabilityRules.values()].filter(
        (rule) => active === undefined || rule.active === active,
      ),
    );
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

    const availabilityRules = input.availabilityRules.map((ruleInput): LocalAvailabilityRule => {
      const now = this.clock();
      return {
        id: this.idFactory(),
        workspaceId: this.workspaceId,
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
          workspaceId: this.workspaceId,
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

    availabilityRules.forEach((rule) => this.availabilityRules.set(rule.id, rule));
    fixedCommitments.forEach((commitment) =>
      this.fixedCommitments.set(commitment.id, commitment),
    );
    return {
      availabilityRules: availabilityRules.map(copy),
      fixedCommitments: fixedCommitments.map(copy),
    };
  }

  async updateAvailabilityRule(
    id: string,
    input: UpdateLocalAvailabilityRule,
  ): Promise<LocalAvailabilityRule> {
    const current = this.require(this.availabilityRules, 'Availability rule', id);
    const updated = mergeDefined<LocalAvailabilityRule>(current, input);
    updated.updatedAt = this.clock();
    assertAvailabilityRule(updated);
    this.availabilityRules.set(id, updated);
    return copy(updated);
  }

  async listFixedCommitments(): Promise<LocalFixedCommitment[]> {
    return sorted(this.fixedCommitments.values());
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
    const current = this.require(this.fixedCommitments, 'Fixed commitment', id);
    const updated = mergeDefined<LocalFixedCommitment>(current, input);
    if (input.title !== undefined) updated.title = requireTitle(input.title);
    updated.recurring = updated.dayOfWeek !== null;
    updated.updatedAt = this.clock();
    assertFixedCommitment(updated);
    this.fixedCommitments.set(id, updated);
    return copy(updated);
  }

  async deleteFixedCommitment(id: string): Promise<void> {
    if (!this.fixedCommitments.delete(id)) {
      throw new LocalPlanningEntityNotFoundError('Fixed commitment', id);
    }
  }

  private require<T>(records: Map<string, T>, entity: string, id: string): T {
    const value = records.get(id);
    if (!value) throw new LocalPlanningEntityNotFoundError(entity, id);
    return value;
  }

  private validateTask(task: LocalTask): void {
    assertTaskDurations(task);
    assertScheduleOrder(task.scheduledStart, task.scheduledEnd);
  }

  /** Validates task links and returns the track the task belongs to. */
  private validateTaskLinks(
    goalId: string | null,
    areaId: string | null,
    habitId: string | null,
    inheritHabitGoal = true,
  ): string | null {
    const goal = goalId ? this.require(this.goals, 'Goal', goalId) : null;
    const area = areaId ? this.require(this.areas, 'Area', areaId) : null;
    const habit = habitId ? this.require(this.habits, 'Habit', habitId) : null;
    return resolveTaskGoalId(goal, area, inheritHabitGoal ? habit : null);
  }

  /** Validates habit links and returns its track: explicit, else the legacy area's. */
  private validateHabitLinks(goalId: string | null, areaId: string | null): string | null {
    const goal = goalId ? this.require(this.goals, 'Goal', goalId) : null;
    const area = areaId ? this.require(this.areas, 'Area', areaId) : null;
    if (goal && area && area.goalId !== goal.id) {
      throw new InvalidLocalPlanningDataError('Habit area must belong to its goal.');
    }
    return goal?.id ?? area?.goalId ?? null;
  }
}
