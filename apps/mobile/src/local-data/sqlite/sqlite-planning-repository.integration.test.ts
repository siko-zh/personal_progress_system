import { bootstrapLocalData } from '../bootstrap';
import { InvalidLocalPlanningDataError, LocalPlanningEntityNotFoundError } from '../planning';
import { NodeSqliteLocalDatabase } from '../testing/node-sqlite-database';
import { LocalSessionAlreadyActiveError } from '../tracking';

describe('SqliteLocalPlanningRepository integration', () => {
  it('round-trips the planning hierarchy through the real SQLite schema', async () => {
    const database = new NodeSqliteLocalDatabase();
    const ids = ['workspace-1', 'goal-1', 'area-1', 'habit-1', 'task-1', 'rule-1', 'fixed-1'];
    let minute = 0;

    try {
      const context = await bootstrapLocalData(async () => database, {
        idFactory: () => ids.shift() ?? `id-${minute}`,
        migrationClock: () => '2026-10-11T09:00:00.000Z',
        repositoryClock: () =>
          `2026-10-11T10:${String(minute++).padStart(2, '0')}:00.000Z`,
      });
      await context.repositories.workspace.create({ locale: 'ru', timezone: 'Asia/Almaty' });
      const planning = context.repositories.planning;

      const goal = await planning.createGoal({ title: 'Backend career', priority: 'HIGH' });
      const area = await planning.createArea({ goalId: goal.id, title: 'Spring' });
      const habit = await planning.createHabit({
        goalId: goal.id,
        areaId: area.id,
        title: 'Study Spring',
        measurementType: 'TIME',
        frequencyType: 'TIMES_PER_WEEK',
        normalTarget: 60,
        minimumTarget: 20,
        targetUnit: 'MINUTES',
      });
      const task = await planning.createTask({
        areaId: area.id,
        habitId: habit.id,
        title: 'Implement local repository',
        estimatedMinutes: 60,
        minimumMinutes: 20,
        scheduledStart: '2026-10-12T08:00:00.000Z',
        scheduledEnd: '2026-10-12T09:00:00.000Z',
        scheduleSource: 'MANUAL',
      });
      const rule = await planning.createAvailabilityRule({
        dayOfWeek: 1,
        startTime: '13:00',
        endTime: '17:00',
        kind: 'PREFERRED',
      });
      const fixed = await planning.createFixedCommitment({
        title: 'Training',
        dayOfWeek: 1,
        startTime: '19:00',
        endTime: '21:00',
      });

      expect(await planning.listGoals('ACTIVE')).toEqual([goal]);
      expect(await planning.listAreas(goal.id)).toEqual([area]);
      expect(await planning.listHabits({ areaId: area.id, active: true })).toEqual([habit]);
      expect(await planning.listTasks({ habitId: habit.id })).toEqual([task]);
      expect(await planning.listAvailabilityRules(true)).toEqual([rule]);
      expect(await planning.listFixedCommitments()).toEqual([fixed]);

      const archivedHabit = await planning.updateHabit(habit.id, { active: false });
      const completedTask = await planning.updateTask(task.id, { status: 'COMPLETED' });
      expect(archivedHabit.active).toBe(false);
      expect(completedTask.completedAt).not.toBeNull();

      await planning.deleteFixedCommitment(fixed.id);
      expect(await planning.listFixedCommitments()).toEqual([]);
      await expect(planning.deleteFixedCommitment(fixed.id)).rejects.toBeInstanceOf(
        LocalPlanningEntityNotFoundError,
      );
    } finally {
      database.close();
    }
  });

  it('rolls back atomic task and availability batches when their transaction fails', async () => {
    const database = new NodeSqliteLocalDatabase();
    let nextId = 0;

    try {
      const context = await bootstrapLocalData(async () => database, {
        idFactory: () => `batch-${nextId++}`,
        migrationClock: () => '2026-10-11T09:00:00.000Z',
        repositoryClock: () => '2026-10-11T10:00:00.000Z',
      });
      await context.repositories.workspace.create({ locale: 'ru', timezone: 'Asia/Almaty' });
      const planning = context.repositories.planning;

      const tasks = await planning.createTasks([
        { title: 'First task', estimatedMinutes: 30 },
        { title: 'Second task', estimatedMinutes: 45 },
      ]);
      expect(await planning.listTasks()).toEqual(tasks);

      database.failNextTransaction = new Error('task batch rollback');
      await expect(
        planning.createTasks([
          { title: 'Rolled back task one', estimatedMinutes: 30 },
          { title: 'Rolled back task two', estimatedMinutes: 30 },
        ]),
      ).rejects.toThrow('task batch rollback');
      expect(await planning.listTasks()).toEqual(tasks);

      const availability = await planning.createAvailabilityBatch({
        availabilityRules: [
          {
            dayOfWeek: 1,
            startTime: '09:00',
            endTime: '12:00',
            kind: 'AVAILABLE',
          },
        ],
        fixedCommitments: [
          {
            title: 'Training',
            dayOfWeek: 1,
            startTime: '18:00',
            endTime: '20:00',
          },
        ],
      });
      expect(await planning.listAvailabilityRules()).toEqual(availability.availabilityRules);
      expect(await planning.listFixedCommitments()).toEqual(availability.fixedCommitments);

      database.failNextTransaction = new Error('availability batch rollback');
      await expect(
        planning.createAvailabilityBatch({
          availabilityRules: [
            {
              dayOfWeek: 2,
              startTime: '13:00',
              endTime: '16:00',
              kind: 'PREFERRED',
            },
          ],
          fixedCommitments: [
            {
              title: 'Lecture',
              date: '2026-10-20',
              startTime: '10:00',
              endTime: '12:00',
            },
          ],
        }),
      ).rejects.toThrow('availability batch rollback');
      expect(await planning.listAvailabilityRules()).toEqual(availability.availabilityRules);
      expect(await planning.listFixedCommitments()).toEqual(availability.fixedCommitments);
    } finally {
      database.close();
    }
  });

  it('persists offline tracking, habit history and immutable session labels in SQLite', async () => {
    const database = new NodeSqliteLocalDatabase();
    const ids = [
      'workspace-1',
      'goal-1',
      'area-1',
      'habit-1',
      'task-1',
      'session-1',
      'entry-1',
    ];
    let now = '2026-10-11T08:00:00.000Z';

    try {
      const options = {
        idFactory: () => ids.shift() ?? 'generated-id',
        migrationClock: () => '2026-10-11T07:00:00.000Z',
        repositoryClock: () => now,
        today: () => '2026-10-11',
      };
      const context = await bootstrapLocalData(async () => database, options);
      await context.repositories.workspace.create({ locale: 'ru', timezone: 'Asia/Almaty' });
      const goal = await context.repositories.planning.createGoal({ title: 'Original goal' });
      const area = await context.repositories.planning.createArea({
        goalId: goal.id,
        title: 'Area',
      });
      const habit = await context.repositories.planning.createHabit({
        goalId: goal.id,
        areaId: area.id,
        title: 'Original habit',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        minimumTarget: 20,
        targetUnit: 'MINUTES',
      });
      const task = await context.repositories.planning.createTask({
        areaId: area.id,
        habitId: habit.id,
        title: 'Original task',
        estimatedMinutes: 45,
      });

      now = '2026-10-11T10:00:00.000Z';
      const started = await context.repositories.tracking.startSession({ taskId: task.id });
      await expect(
        context.repositories.tracking.startSession({ title: 'Second' }),
      ).rejects.toBeInstanceOf(LocalSessionAlreadyActiveError);

      const reopened = await bootstrapLocalData(async () => database, options);
      expect(await reopened.repositories.tracking.getActiveSession()).toEqual(started);
      now = '2026-10-11T10:15:00.000Z';
      await reopened.repositories.tracking.pauseSession(started.id);
      now = '2026-10-11T10:20:00.000Z';
      await reopened.repositories.tracking.resumeSession(started.id);
      now = '2026-10-11T10:50:00.000Z';
      const completed = await reopened.repositories.tracking.completeSession(started.id, {
        resultNote: 'Stored on device',
        completeTask: true,
      });
      expect(completed).toMatchObject({
        focusedSeconds: 2700,
        durationMinutes: 45,
        status: 'COMPLETED',
      });
      expect(await reopened.repositories.planning.getTask(task.id)).toMatchObject({
        status: 'COMPLETED',
      });

      now = '2026-10-11T10:51:00.000Z';
      const entry = await reopened.repositories.tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-11',
        status: 'MINIMUM',
        value: 20,
        note: 'Kept the chain',
      });
      now = '2026-10-11T10:52:00.000Z';
      const replaced = await reopened.repositories.tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-11',
        status: 'DONE',
        value: 60,
      });
      expect(replaced).toMatchObject({ id: entry.id, createdAt: entry.createdAt });

      await reopened.repositories.planning.updateTask(task.id, { title: 'Renamed task' });
      await reopened.repositories.planning.updateHabit(habit.id, {
        title: 'Renamed habit',
        normalTarget: 90,
        minimumTarget: 30,
      });
      await reopened.repositories.planning.updateGoal(goal.id, { title: 'Renamed goal' });
      expect((await reopened.repositories.tracking.listSessions())[0]).toMatchObject({
        taskTitle: 'Original task',
        habitTitle: 'Original habit',
        goalTitle: 'Original goal',
      });
      expect(await reopened.repositories.tracking.listHabitEntries(habit.id)).toEqual([
        replaced,
      ]);
    } finally {
      database.close();
    }
  });

  it('links tasks to a track directly or through a legacy area, and attributes their sessions', async () => {
    const database = new NodeSqliteLocalDatabase();
    try {
      const context = await bootstrapLocalData(async () => database);
      await context.repositories.workspace.create({ locale: 'ru', timezone: 'Asia/Bishkek' });
      const { planning, tracking } = context.repositories;
      const java = await planning.createGoal({ title: 'Java' });
      const diploma = await planning.createGoal({ title: 'Diploma' });
      const spring = await planning.createArea({ goalId: java.id, title: 'Spring' });

      const direct = await planning.createTask({ title: 'Write chapter 2.1', goalId: diploma.id });
      const viaArea = await planning.createTask({ title: 'Kafka consumer', areaId: spring.id });
      expect(direct.goalId).toBe(diploma.id);
      expect(viaArea.goalId).toBe(java.id);
      await expect(
        planning.createTask({ title: 'Mismatch', goalId: diploma.id, areaId: spring.id }),
      ).rejects.toThrow('Task area must belong to its track.');
      expect((await planning.listTasks({ goalId: java.id })).map((task) => task.id)).toEqual([
        viaArea.id,
      ]);

      // Moving a task to another track drops its hidden legacy area of the old one.
      const moved = await planning.updateTask(viaArea.id, { goalId: diploma.id });
      expect(moved).toMatchObject({ goalId: diploma.id, areaId: null });

      const session = await tracking.createManualSession({ taskId: direct.id, durationMinutes: 40 });
      expect(session).toMatchObject({ goalId: diploma.id, goalTitle: 'Diploma' });

      // Habit linked directly to a track passes its track to tasks created for it (TRK004).
      const directHabit = await planning.createHabit({
        goalId: diploma.id,
        title: 'Write thesis',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 45,
      });
      const scheduledFromHabit = await planning.createTask({
        title: directHabit.title,
        habitId: directHabit.id,
      });
      const [batchedFromHabit] = await planning.createTasks([
        { title: directHabit.title, habitId: directHabit.id },
      ]);
      expect(scheduledFromHabit.goalId).toBe(diploma.id);
      expect(batchedFromHabit.goalId).toBe(diploma.id);
    } finally {
      database.close();
    }
  });

  it('assigns the first palette colour unused by active tracks and validates colours', async () => {
    const database = new NodeSqliteLocalDatabase();
    try {
      const context = await bootstrapLocalData(async () => database);
      await context.repositories.workspace.create({ locale: 'ru', timezone: 'Asia/Almaty' });
      const planning = context.repositories.planning;
      const goals = [];
      for (let i = 0; i < 3; i++) goals.push(await planning.createGoal({ title: `G${i}` }));
      expect(goals.map((goal) => goal.color)).toEqual(['teal', 'green', 'amber']);

      // An archived track frees its colour; an explicit colour is kept even if taken.
      await planning.updateGoal(goals[1].id, { status: 'ARCHIVED' });
      expect((await planning.createGoal({ title: 'Reuse' })).color).toBe('green');
      expect((await planning.createGoal({ title: 'Explicit', color: 'teal' })).color).toBe('teal');

      // All eight in use: back to teal.
      const full = planning;
      for (let i = 0; i < 8; i++) await full.createGoal({ title: `F${i}`, color: (['teal', 'green', 'amber', 'orange', 'rose', 'violet', 'brown', 'slate'] as const)[i] });
      expect((await full.createGoal({ title: 'Ninth' })).color).toBe('teal');

      const updated = await planning.updateGoal(goals[0].id, { color: 'slate' });
      expect(updated.color).toBe('slate');
      expect((await planning.getGoal(goals[0].id))?.color).toBe('slate');
      await expect(planning.updateGoal(goals[0].id, { color: '#ff0000' as never })).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
      await expect(planning.createGoal({ title: 'Bad', color: 'blue' as never })).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
      expect((await planning.getGoal(goals[0].id))?.color).toBe('slate');
    } finally {
      database.close();
    }
  });

  it('persists and atomically replaces track streak norm history in SQLite with Monday validation', async () => {
    const database = new NodeSqliteLocalDatabase();
    try {
      const context = await bootstrapLocalData(async () => database, {
        migrationClock: () => '2026-10-11T09:00:00.000Z',
        repositoryClock: () => '2026-10-11T10:00:00.000Z',
      });
      await context.repositories.workspace.create({ locale: 'ru', timezone: 'Asia/Almaty' });
      const planning = context.repositories.planning;
      const track = await planning.createGoal({ title: 'Chess' });
      const other = await planning.createGoal({ title: 'Languages' });

      await planning.setGoalStreakNorm(track.id, '2026-10-12', 3);
      await planning.setGoalStreakNorm(track.id, '2026-10-12', 4);
      await planning.setGoalStreakNorm(track.id, '2026-10-05', 2);
      await planning.setGoalStreakNorm(other.id, '2026-10-12', null);

      expect(await planning.listGoalStreakNorms(track.id)).toEqual([
        { goalId: track.id, effectiveWeek: '2026-10-05', weeklyNorm: 2 },
        { goalId: track.id, effectiveWeek: '2026-10-12', weeklyNorm: 4 },
      ]);
      expect(await planning.listGoalStreakNorms()).toHaveLength(3);

      const replaced = await planning.replaceGoalStreakNormsFrom(track.id, '2026-10-12', [
        { effectiveWeek: '2026-10-12', weeklyNorm: 3 },
        { effectiveWeek: '2026-10-19', weeklyNorm: 6 },
      ]);
      expect(replaced).toEqual([
        { goalId: track.id, effectiveWeek: '2026-10-05', weeklyNorm: 2 },
        { goalId: track.id, effectiveWeek: '2026-10-12', weeklyNorm: 3 },
        { goalId: track.id, effectiveWeek: '2026-10-19', weeklyNorm: 6 },
      ]);

      // Rejects non-Monday, invalid norm, duplicate week, or entry before fromWeek without altering stored rows.
      await expect(planning.setGoalStreakNorm(track.id, '2026-10-14', 3)).rejects.toBeInstanceOf(
        InvalidLocalPlanningDataError,
      );
      await expect(planning.setGoalStreakNorm(track.id, '2026-10-12', 8)).rejects.toBeInstanceOf(
        InvalidLocalPlanningDataError,
      );
      await expect(
        planning.replaceGoalStreakNormsFrom(track.id, '2026-10-12', [
          { effectiveWeek: '2026-10-05', weeklyNorm: 5 },
        ]),
      ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
      await expect(planning.setGoalStreakNorm('missing', '2026-10-12', 3)).rejects.toBeInstanceOf(
        LocalPlanningEntityNotFoundError,
      );
      expect(await planning.listGoalStreakNorms(track.id)).toEqual(replaced);
    } finally {
      database.close();
    }
  });
});
