import { createTestLocalData, type TestLocalData } from '@/local-data/testing/test-local-data';
import {
  applyPlanProposal,
  createPlanProposal,
  createPlanProposals,
  loadPlacementOptions,
  loadPlanningCalendar,
  loadPlanningToday,
  placeAction,
  rejectPlanProposal,
  scheduleAction,
  unscheduleAction,
} from './planning-read-model';

// Monday 21 September 2026, 08:00 in Prague.
const NOW = '2026-09-21T06:00:00.000Z';

async function seedPlanning(): Promise<TestLocalData> {
  const data = await createTestLocalData({ now: NOW, timezone: 'Europe/Prague' });
  const { planning } = data.repositories;
  for (const dayOfWeek of [1, 2, 3, 4, 5, 6, 7]) {
    await planning.createAvailabilityRule({ dayOfWeek, startTime: '09:00', endTime: '12:00', kind: 'AVAILABLE' });
  }
  await planning.createAvailabilityRule({ dayOfWeek: 1, startTime: '10:00', endTime: '11:00', kind: 'PREFERRED' });
  await planning.createFixedCommitment({ title: 'Lecture', dayOfWeek: 2, startTime: '09:00', endTime: '11:00' });
  data.useIds('habit-java', 'habit-read', 'task-1');
  await planning.createHabit({
    title: 'Java',
    measurementType: 'TIME',
    frequencyType: 'TIMES_PER_WEEK',
    frequencyConfig: JSON.stringify({ times: 3 }),
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  await planning.createHabit({ title: 'Read', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 30, targetUnit: 'MINUTES' });
  await planning.createTask({ title: 'Write report', estimatedMinutes: 45 });
  return data;
}

describe('local planning read model', () => {
  it('builds a calendar with fixed blocks, free windows and work that needs a time', async () => {
    const data = await seedPlanning();

    const calendar = await loadPlanningCalendar(data, '2026-09-21', '2026-09-22');

    expect(calendar.timezone).toBe('Europe/Prague');
    expect(calendar.now).toBe(NOW);
    expect(await loadPlanningToday(data)).toBe('2026-09-21');
    expect(calendar.days[0]).toMatchObject({
      date: '2026-09-21',
      availableMinutes: 180,
      overloaded: false,
      freeWindows: [
        { startTime: '09:00', endTime: '10:00', durationMinutes: 60, preferred: false },
        { startTime: '10:00', endTime: '11:00', durationMinutes: 60, preferred: true },
        { startTime: '11:00', endTime: '12:00', durationMinutes: 60, preferred: false },
      ],
    });
    expect(calendar.days[1]).toMatchObject({
      fixedCommitments: [expect.objectContaining({ title: 'Lecture', recurring: true })],
      availableMinutes: 60,
    });
    expect(calendar.unscheduledTasks.map((task) => task.id)).toEqual(['task-1']);
    expect(calendar.unscheduledHabits.map((habit) => habit.id)).toEqual(['habit-read', 'habit-java']);
    await expect(loadPlanningCalendar(data, '2026-09-21', '2026-10-30')).rejects.toThrow(
      'between 1 and 31 days',
    );
  });

  it('names and colours every track, and says which track an unscheduled habit builds', async () => {
    const data = await createTestLocalData({ now: NOW, timezone: 'Europe/Prague' });
    const { planning } = data.repositories;
    data.useIds('goal-1', 'goal-2', 'area-1', 'habit-direct', 'habit-area', 'habit-free', 'task-1');
    await planning.createGoal({ title: 'Java', color: 'rose' });
    await planning.createGoal({ title: 'Diploma', color: 'violet' });
    await planning.createArea({ goalId: 'goal-2', title: 'Chapter' });
    const base = { measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 30, targetUnit: 'MINUTES' } as const;
    await planning.createHabit({ ...base, title: 'Direct', goalId: 'goal-1' });
    await planning.createHabit({ ...base, title: 'Through area', areaId: 'area-1' });
    await planning.createHabit({ ...base, title: 'Free' });
    await planning.createTask({ title: 'Report', goalId: 'goal-1' });

    const calendar = await loadPlanningCalendar(data, '2026-09-21', '2026-09-21');

    expect(calendar.tracks).toEqual({
      'goal-1': { title: 'Java', color: 'rose' },
      'goal-2': { title: 'Diploma', color: 'violet' },
    });
    expect(Object.fromEntries(calendar.unscheduledHabits.map((habit) => [habit.id, habit.goalId]))).toEqual({
      'habit-direct': 'goal-1',
      'habit-area': 'goal-2',
      'habit-free': null,
    });
    expect(calendar.unscheduledTasks[0].goalId).toBe('goal-1');
  });

  it('schedules habits and tasks anywhere but taken time and unschedules them', async () => {
    const data = await seedPlanning();

    const habitTask = await scheduleAction(data, {
      habitId: 'habit-java',
      date: '2026-09-21',
      startTime: '09:00',
      endTime: '10:00',
      targetVersion: 'NORMAL',
    });

    expect(habitTask).toMatchObject({
      title: 'Java',
      habitId: 'habit-java',
      estimatedMinutes: 60,
      minimumMinutes: 20,
      scheduledStart: '2026-09-21T07:00:00.000Z',
      scheduledEnd: '2026-09-21T08:00:00.000Z',
      scheduleSource: 'MANUAL',
    });
    await expect(
      scheduleAction(data, { taskId: 'task-1', date: '2026-09-21', startTime: '09:30', endTime: '10:15', targetVersion: 'NORMAL' }),
    ).rejects.toThrow('overlaps busy time or another plan');
    await expect(
      scheduleAction(data, { habitId: 'habit-java', date: '2026-09-21', startTime: '10:00', endTime: '10:15', targetVersion: 'NORMAL' }),
    ).rejects.toThrow('shorter than the requested target version');
    const moved = await scheduleAction(data, {
      taskId: 'task-1',
      date: '2026-09-21',
      startTime: '10:00',
      endTime: '10:45',
      targetVersion: 'NORMAL',
    });
    expect(moved.scheduledStart).toBe('2026-09-21T08:00:00.000Z');

    const calendar = await loadPlanningCalendar(data, '2026-09-21', '2026-09-21');
    expect(calendar.days[0].scheduledActions.map((task) => task.title)).toEqual(['Java', 'Write report']);
    expect(calendar.unscheduledHabits.map((habit) => habit.id)).toEqual(['habit-read']);

    const unscheduled = await unscheduleAction(data, 'task-1');
    expect(unscheduled).toMatchObject({ scheduledStart: null, scheduledEnd: null, scheduleSource: null });
  });

  it('lets the user place work outside free time, but never on fixed time', async () => {
    const data = await seedPlanning();

    // Monday evening is not marked as free: allowed, and the calendar notes it.
    const evening = await scheduleAction(data, {
      taskId: 'task-1',
      date: '2026-09-21',
      startTime: '18:00',
      endTime: '18:45',
      targetVersion: 'NORMAL',
    });
    expect(evening.scheduledStart).toBe('2026-09-21T16:00:00.000Z');
    const calendar = await loadPlanningCalendar(data, '2026-09-21', '2026-09-21');
    expect(calendar.days[0]).toMatchObject({ outsideFreeTime: ['task-1'], overloaded: false });

    // Tuesday's lecture is fixed time.
    await expect(
      scheduleAction(data, { habitId: 'habit-java', date: '2026-09-22', startTime: '10:00', endTime: '11:00', targetVersion: 'NORMAL' }),
    ).rejects.toThrow('overlaps busy time or another plan');
  });

  it('puts a habit or a task on a chosen start time, keeping its length', async () => {
    const data = await seedPlanning();

    expect(await loadPlacementOptions(data)).toEqual([
      { kind: 'habit', id: 'habit-read', title: 'Read', minutes: 30 },
      { kind: 'habit', id: 'habit-java', title: 'Java', minutes: 60 },
      { kind: 'task', id: 'task-1', title: 'Write report', minutes: 45 },
    ]);

    const java = await placeAction(data, { habitId: 'habit-java', date: '2026-09-21', startTime: '13:00' });
    expect(java).toMatchObject({
      habitId: 'habit-java',
      scheduledStart: '2026-09-21T11:00:00.000Z',
      scheduledEnd: '2026-09-21T12:00:00.000Z',
      estimatedMinutes: 60,
    });
    // A scheduled task is no longer offered; a placed habit still is (another session).
    const report = await placeAction(data, { taskId: 'task-1', date: '2026-09-21', startTime: '14:15' });
    expect(report.scheduledEnd).toBe('2026-09-21T13:00:00.000Z');
    expect((await loadPlacementOptions(data)).map((option) => option.id)).toEqual(['habit-read', 'habit-java']);

    await expect(
      placeAction(data, { habitId: 'habit-read', date: '2026-09-21', startTime: '13:30' }),
    ).rejects.toThrow('overlaps busy time or another plan');
    await expect(
      placeAction(data, { habitId: 'habit-java', date: '2026-09-21', startTime: '23:30' }),
    ).rejects.toThrow('end after midnight');
  });

  it('proposes spaced candidate slots without writing anything', async () => {
    const data = await seedPlanning();

    const proposal = await createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 7 });

    expect(proposal).toMatchObject({ habitId: 'habit-java', habitTitle: 'Java', status: 'PENDING', warnings: [] });
    expect(proposal.candidates.map((slot) => [slot.date, slot.startTime, slot.endTime])).toEqual([
      ['2026-09-21', '10:00', '11:00'],
      ['2026-09-23', '09:00', '10:00'],
      ['2026-09-25', '09:00', '10:00'],
    ]);
    expect(await data.repositories.planning.listTasks()).toHaveLength(1);
  });

  it('never proposes a slot that has already passed in the workspace timezone', async () => {
    const data = await seedPlanning();
    data.setNow('2026-09-21T08:30:00.000Z'); // 10:30 in Prague.

    const proposal = await createPlanProposal(data, {
      habitId: 'habit-java',
      date: '2026-09-21',
      horizonDays: 1,
    });

    expect(proposal.candidates.map((slot) => slot.startTime)).toEqual(['11:00']);
  });

  it('proposes only the remaining recurrence after scheduled and completed days', async () => {
    const data = await seedPlanning();
    data.setNow('2026-09-25T12:00:00.000Z');
    await data.repositories.planning.createTask({
      title: 'Java',
      habitId: 'habit-java',
      scheduledStart: '2026-09-28T07:00:00.000Z',
      scheduledEnd: '2026-09-28T08:00:00.000Z',
      scheduleSource: 'MANUAL',
    });
    await data.repositories.tracking.upsertHabitEntry({
      habitId: 'habit-java',
      localDate: '2026-09-25',
      status: 'DONE',
      value: 60,
    });

    const proposal = await createPlanProposal(data, {
      habitId: 'habit-java',
      date: '2026-09-25',
      horizonDays: 7,
    });

    expect(proposal.candidates).toHaveLength(1);
    expect(['2026-09-25', '2026-09-28']).not.toContain(proposal.candidates[0].date);
  });

  it('reserves candidates while building a multi-habit proposal batch', async () => {
    const data = await seedPlanning();

    const proposals = await createPlanProposals(data, {
      habitIds: ['habit-java', 'habit-read'],
      date: '2026-09-21',
      horizonDays: 7,
    });
    const [java, read] = proposals;

    for (const first of java.candidates) {
      expect(
        read.candidates.some(
          (second) =>
            second.date === first.date &&
            second.startTime < first.endTime &&
            first.startTime < second.endTime,
        ),
      ).toBe(false);
    }
  });

  it('gives no time block to a yes / no habit, nor a proposal to a habit already done that day', async () => {
    const data = await seedPlanning();
    const { planning, tracking } = data.repositories;
    data.useIds('habit-sleep');
    await planning.createHabit({ title: 'Sleep by 23:30', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await tracking.createManualSession({ habitId: 'habit-read', startedAt: '2026-09-21T05:00:00.000Z', durationMinutes: 30 });

    const proposals = await createPlanProposals(data, {
      habitIds: ['habit-java', 'habit-read', 'habit-sleep'],
      date: '2026-09-21',
      horizonDays: 1,
    });
    expect(proposals.map((proposal) => proposal.habitId)).toEqual(['habit-java']);
    const calendar = await loadPlanningCalendar(data, '2026-09-21', '2026-09-21');
    expect(calendar.unscheduledHabits.map((habit) => habit.id)).not.toContain('habit-sleep');
    expect((await loadPlacementOptions(data)).map((option) => option.id)).not.toContain('habit-sleep');
  });

  it('applies only confirmed slots, re-validating edits and conflicts between them', async () => {
    const data = await seedPlanning();
    const proposal = await createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 7 });
    const [first, second] = proposal.candidates;

    await expect(
      applyPlanProposal(data, proposal, {
        proposalId: proposal.id,
        slotIds: [first.id, second.id],
        slotOverrides: [
          { slotId: first.id, date: '2026-09-21', startTime: '09:00', endTime: '10:00' },
          { slotId: second.id, date: '2026-09-21', startTime: '09:30', endTime: '10:30' },
        ],
      }),
    ).rejects.toThrow('no longer fits availability or conflicts');
    await expect(
      applyPlanProposal(data, proposal, {
        proposalId: proposal.id,
        slotIds: [first.id],
        slotOverrides: [{ slotId: first.id, date: '2026-09-21', startTime: '09:00', endTime: '09:30' }],
      }),
    ).rejects.toThrow('preserve its proposed duration');
    expect(await data.repositories.planning.listTasks({ habitId: 'habit-java' })).toEqual([]);

    const created = await applyPlanProposal(data, proposal, {
      proposalId: proposal.id,
      slotIds: [first.id, second.id],
      slotOverrides: [{ slotId: first.id, date: '2026-09-21', startTime: '11:00', endTime: '12:00' }],
    });

    expect(created.map((task) => [task.scheduledStart, task.scheduleSource, task.minimumMinutes])).toEqual([
      ['2026-09-21T09:00:00.000Z', 'AI_PROPOSAL', 20],
      ['2026-09-23T07:00:00.000Z', 'AI_PROPOSAL', 20],
    ]);
    expect(proposal.status).toBe('EDITED');
    await expect(applyPlanProposal(data, proposal, {
      proposalId: proposal.id, slotIds: [first.id], slotOverrides: [],
    })).rejects.toThrow('not pending');
  });

  it('rejects or expires stale proposals without changing stored tasks', async () => {
    const data = await seedPlanning();
    const rejected = await createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 1 });
    rejectPlanProposal(rejected);
    expect(rejected.status).toBe('REJECTED');
    await expect(applyPlanProposal(data, rejected, {
      proposalId: rejected.id, slotIds: [rejected.candidates[0].id], slotOverrides: [],
    })).rejects.toThrow('not pending');

    const changed = await createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 1 });
    await data.repositories.planning.updateHabit('habit-java', { normalTarget: 90 });
    await expect(applyPlanProposal(data, changed, {
      proposalId: changed.id, slotIds: [changed.candidates[0].id], slotOverrides: [],
    })).rejects.toThrow('habit changed');

    const expired = await createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 1 });
    data.setNow('2026-09-22T06:00:00.000Z');
    await expect(applyPlanProposal(data, expired, {
      proposalId: expired.id, slotIds: [expired.candidates[0].id], slotOverrides: [],
    })).rejects.toThrow('in the past');
    expect(await data.repositories.planning.listTasks({ habitId: 'habit-java' })).toEqual([]);
  });

  it('rechecks recurrence and real calendar dates before acceptance', async () => {
    const data = await seedPlanning();
    const proposal = await createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 1 });
    const input = { proposalId: proposal.id, slotIds: [proposal.candidates[0].id], slotOverrides: [] };
    await expect(applyPlanProposal(data, proposal, {
      ...input,
      slotOverrides: [{ slotId: input.slotIds[0], date: '2026-02-31', startTime: '09:00', endTime: '10:00' }],
    })).rejects.toThrow('valid YYYY-MM-DD');
    await data.repositories.tracking.upsertHabitEntry({ habitId: 'habit-java', localDate: '2026-09-21', status: 'DONE', value: 60 });
    await expect(applyPlanProposal(data, proposal, input)).rejects.toThrow('recurrence is already covered');
    expect(await data.repositories.planning.listTasks({ habitId: 'habit-java' })).toEqual([]);
    await expect(createPlanProposal(data, { habitId: 'habit-java', date: '2026-09-21', horizonDays: 31 })).rejects.toThrow('between 1 and 7');
  });
});

describe('pinned weekdays in planning', () => {
  it('proposes slots and asks for time only on the habit days', async () => {
    // Monday 21 September 2026, 08:00 UTC.
    const data = await createTestLocalData({ now: '2026-09-21T08:00:00.000Z' });
    const { planning } = data.repositories;
    for (const dayOfWeek of [1, 2, 3, 4, 5, 6, 7]) {
      await planning.createAvailabilityRule({ dayOfWeek, startTime: '09:00', endTime: '12:00', kind: 'AVAILABLE' });
    }
    data.useIds('habit-english');
    await planning.createHabit({
      title: 'English',
      measurementType: 'TIME',
      frequencyType: 'TIMES_PER_WEEK',
      frequencyConfig: JSON.stringify({ times: 2, days: [2, 4] }),
      normalTarget: 30,
      targetUnit: 'MINUTES',
    });

    const proposal = await createPlanProposal(data, { habitId: 'habit-english', date: '2026-09-21', horizonDays: 7 });
    const monday = await loadPlanningCalendar(data, '2026-09-21', '2026-09-21');
    const tuesday = await loadPlanningCalendar(data, '2026-09-22', '2026-09-22');

    expect(proposal.candidates.map((slot) => slot.date)).toEqual(['2026-09-22', '2026-09-24']);
    expect(monday.unscheduledHabits).toEqual([]);
    expect(tuesday.unscheduledHabits.map((habit) => habit.id)).toEqual(['habit-english']);
  });
});
