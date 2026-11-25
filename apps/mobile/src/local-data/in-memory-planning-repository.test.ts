import { InMemoryLocalPlanningRepository } from './in-memory-planning-repository';
import {
  InvalidLocalPlanningDataError,
  LocalPlanningEntityNotFoundError,
} from './planning';

function repository() {
  const ids = [
    'goal-1',
    'area-1',
    'habit-1',
    'task-1',
    'rule-1',
    'commitment-1',
  ];
  let minute = 0;
  return new InMemoryLocalPlanningRepository('workspace-1', {
    idFactory: () => ids.shift() ?? `generated-${minute}`,
    clock: () => `2026-10-11T10:${String(minute++).padStart(2, '0')}:00.000Z`,
  });
}

describe('InMemoryLocalPlanningRepository', () => {
  it('persists the local planning hierarchy and supports archive/edit flows', async () => {
    const planning = repository();
    const goal = await planning.createGoal({
      title: '  Become a backend developer  ',
      priority: 'HIGH',
      startDate: '2026-10-11',
      targetDate: '2027-06-01',
    });
    const area = await planning.createArea({ goalId: goal.id, title: 'Java', weight: 2 });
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
      title: 'Build repository adapter',
      estimatedMinutes: 60,
      minimumMinutes: 20,
    });

    expect(goal.title).toBe('Become a backend developer');
    expect(await planning.listAreas(goal.id)).toEqual([area]);
    expect(await planning.listHabits({ goalId: goal.id, active: true })).toEqual([habit]);
    expect(await planning.listTasks({ areaId: area.id })).toEqual([task]);

    const completed = await planning.updateTask(task.id, { status: 'COMPLETED' });
    expect(completed.completedAt).not.toBeNull();
    const reopened = await planning.updateTask(task.id, { status: 'TODO' });
    expect(reopened).toMatchObject({ completedAt: null, skipReason: null });

    await planning.updateHabit(habit.id, { active: false });
    await planning.updateGoal(goal.id, { status: 'ARCHIVED' });
    expect(await planning.listHabits({ active: true })).toEqual([]);
    expect(await planning.listGoals('ARCHIVED')).toHaveLength(1);
  });

  it('stores availability and one-off/recurring commitments distinctly', async () => {
    const planning = repository();
    const rule = await planning.createAvailabilityRule({
      dayOfWeek: 2,
      startTime: '14:00',
      endTime: '18:00',
      kind: 'PREFERRED',
    });
    const oneOff = await planning.createFixedCommitment({
      title: 'Exam',
      date: '2026-10-20',
      startTime: '09:00',
      endTime: '11:00',
    });
    const recurring = await planning.createFixedCommitment({
      title: 'Training',
      dayOfWeek: 3,
      startTime: '19:00',
      endTime: '21:00',
    });

    expect(rule.source).toBe('MANUAL');
    expect(oneOff.recurring).toBe(false);
    expect(recurring.recurring).toBe(true);

    await planning.updateAvailabilityRule(rule.id, { active: false });
    expect(await planning.listAvailabilityRules(true)).toEqual([]);
    await planning.deleteFixedCommitment(oneOff.id);
    expect(await planning.listFixedCommitments()).toEqual([recurring]);
  });

  it('creates task and availability batches atomically after validating every input', async () => {
    const planning = repository();

    await expect(
      planning.createTasks([
        { title: 'Valid task', estimatedMinutes: 30 },
        { title: 'Invalid task', minimumMinutes: 45, estimatedMinutes: 30 },
      ]),
    ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    expect(await planning.listTasks()).toEqual([]);

    const tasks = await planning.createTasks([
      { title: 'First task', estimatedMinutes: 30 },
      { title: 'Second task', estimatedMinutes: 45 },
    ]);
    expect(await planning.listTasks()).toEqual(tasks);

    await expect(
      planning.createAvailabilityBatch({
        availabilityRules: [
          { dayOfWeek: 2, startTime: '09:00', endTime: '12:00', kind: 'AVAILABLE' },
        ],
        fixedCommitments: [
          { title: 'Missing date', startTime: '10:00', endTime: '11:00' },
        ],
      }),
    ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    expect(await planning.listAvailabilityRules()).toEqual([]);
    expect(await planning.listFixedCommitments()).toEqual([]);

    const availability = await planning.createAvailabilityBatch({
      availabilityRules: [
        {
          dayOfWeek: 2,
          startTime: '09:00',
          endTime: '12:00',
          kind: 'AVAILABLE',
          source: 'NATURAL_LANGUAGE',
        },
      ],
      fixedCommitments: [
        {
          title: 'Training',
          dayOfWeek: 2,
          startTime: '18:00',
          endTime: '20:00',
          source: 'NATURAL_LANGUAGE',
        },
      ],
    });
    expect(await planning.listAvailabilityRules()).toEqual(availability.availabilityRules);
    expect(await planning.listFixedCommitments()).toEqual(availability.fixedCommitments);
  });

  it('rejects invalid relationships, targets, schedules and time ranges', async () => {
    const planning = repository();
    const goal = await planning.createGoal({ title: 'Goal' });
    const area = await planning.createArea({ goalId: goal.id, title: 'Area' });

    await expect(
      planning.createArea({ goalId: 'missing', title: 'Area' }),
    ).rejects.toBeInstanceOf(LocalPlanningEntityNotFoundError);
    await expect(
      planning.createHabit({
        areaId: area.id,
        title: 'Habit',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 10,
        minimumTarget: 20,
      }),
    ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    await expect(
      planning.createTask({
        title: 'Task',
        scheduledStart: '2026-10-11T12:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    await expect(
      planning.createAvailabilityRule({
        dayOfWeek: 8,
        startTime: '14:00',
        endTime: '13:00',
        kind: 'AVAILABLE',
      }),
    ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    await expect(
      planning.createFixedCommitment({
        title: 'Ambiguous',
        date: '2026-10-12',
        dayOfWeek: 1,
        startTime: '10:00',
        endTime: '11:00',
      }),
    ).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
  });

  it('assigns the first palette colour unused by active tracks and validates colours', async () => {
    const planning = repository();
    const goals = [];
    for (let i = 0; i < 3; i++) goals.push(await planning.createGoal({ title: `G${i}` }));
    expect(goals.map((goal) => goal.color)).toEqual(['teal', 'green', 'amber']);

    // An archived track frees its colour; an explicit colour is kept even if taken.
    await planning.updateGoal(goals[1].id, { status: 'ARCHIVED' });
    expect((await planning.createGoal({ title: 'Reuse' })).color).toBe('green');
    expect((await planning.createGoal({ title: 'Explicit', color: 'teal' })).color).toBe('teal');

    // All eight in use: back to teal.
    const full = repository();
    for (let i = 0; i < 8; i++) await full.createGoal({ title: `F${i}`, color: (['teal', 'green', 'amber', 'orange', 'rose', 'violet', 'brown', 'slate'] as const)[i] });
    expect((await full.createGoal({ title: 'Ninth' })).color).toBe('teal');

    const updated = await planning.updateGoal(goals[0].id, { color: 'slate' });
    expect(updated.color).toBe('slate');
    expect((await planning.getGoal(goals[0].id))?.color).toBe('slate');
    await expect(planning.updateGoal(goals[0].id, { color: '#ff0000' as never })).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    await expect(planning.createGoal({ title: 'Bad', color: 'blue' as never })).rejects.toBeInstanceOf(InvalidLocalPlanningDataError);
    expect((await planning.getGoal(goals[0].id))?.color).toBe('slate');
  });

  it('inherits the track of a directly linked habit when creating a scheduled task (TRK004)', async () => {
    const planning = repository();
    const track = await planning.createGoal({ title: 'English' });
    const habit = await planning.createHabit({
      goalId: track.id,
      title: 'Speaking',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 30,
    });
    const single = await planning.createTask({ title: habit.title, habitId: habit.id });
    const [batched] = await planning.createTasks([{ title: habit.title, habitId: habit.id }]);
    expect(single.goalId).toBe(track.id);
    expect(batched.goalId).toBe(track.id);
  });

  it('stores and replaces track streak norm history with Monday and 1..7 validation', async () => {
    const planning = repository();
    const track = await planning.createGoal({ title: 'Chess' });

    expect(await planning.listGoalStreakNorms(track.id)).toEqual([]);
    await planning.setGoalStreakNorm(track.id, '2026-10-12', 3);
    await planning.setGoalStreakNorm(track.id, '2026-10-12', 4);
    await planning.setGoalStreakNorm(track.id, '2026-10-05', 2);
    expect(await planning.listGoalStreakNorms(track.id)).toEqual([
      { goalId: track.id, effectiveWeek: '2026-10-05', weeklyNorm: 2 },
      { goalId: track.id, effectiveWeek: '2026-10-12', weeklyNorm: 4 },
    ]);

    const replaced = await planning.replaceGoalStreakNormsFrom(track.id, '2026-10-12', [
      { effectiveWeek: '2026-10-12', weeklyNorm: 3 },
      { effectiveWeek: '2026-10-19', weeklyNorm: 5 },
    ]);
    expect(replaced).toEqual([
      { goalId: track.id, effectiveWeek: '2026-10-05', weeklyNorm: 2 },
      { goalId: track.id, effectiveWeek: '2026-10-12', weeklyNorm: 3 },
      { goalId: track.id, effectiveWeek: '2026-10-19', weeklyNorm: 5 },
    ]);

    await expect(planning.setGoalStreakNorm(track.id, '2026-10-13', 3)).rejects.toBeInstanceOf(
      InvalidLocalPlanningDataError,
    );
    await expect(planning.setGoalStreakNorm(track.id, '2026-10-12', 0)).rejects.toBeInstanceOf(
      InvalidLocalPlanningDataError,
    );
    await expect(planning.setGoalStreakNorm(track.id, '2026-10-12', 8)).rejects.toBeInstanceOf(
      InvalidLocalPlanningDataError,
    );
    await expect(planning.setGoalStreakNorm('missing', '2026-10-12', 3)).rejects.toBeInstanceOf(
      LocalPlanningEntityNotFoundError,
    );
  });
});
