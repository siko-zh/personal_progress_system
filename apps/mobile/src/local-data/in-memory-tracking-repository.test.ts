import { InMemoryLocalPlanningRepository } from './in-memory-planning-repository';
import { InMemoryLocalTrackingRepository } from './in-memory-tracking-repository';
import {
  InvalidLocalTrackingDataError,
  LocalSessionAlreadyActiveError,
  LocalSessionNotActiveError,
} from './tracking';

function queuedClock(values: string[]) {
  let last = values.at(-1) ?? '2026-10-11T00:00:00.000Z';
  return () => {
    last = values.shift() ?? last;
    return last;
  };
}

async function fixture(trackingTimes: string[]) {
  const planningIds = ['goal-1', 'area-1', 'habit-1', 'task-1'];
  let planningMinute = 0;
  const planning = new InMemoryLocalPlanningRepository('workspace-1', {
    idFactory: () => planningIds.shift() ?? `planning-${planningMinute}`,
    clock: () =>
      `2026-10-11T08:${String(planningMinute++).padStart(2, '0')}:00.000Z`,
  });
  const goal = await planning.createGoal({ title: 'Original goal' });
  const area = await planning.createArea({ goalId: goal.id, title: 'Area' });
  const habit = await planning.createHabit({
    goalId: goal.id,
    areaId: area.id,
    title: 'Original habit',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  const task = await planning.createTask({
    areaId: area.id,
    habitId: habit.id,
    title: 'Original task',
    estimatedMinutes: 45,
  });
  let id = 0;
  const tracking = new InMemoryLocalTrackingRepository('workspace-1', planning, {
    idFactory: () => `tracking-${++id}`,
    clock: queuedClock(trackingTimes),
    timezone: 'Asia/Almaty',
    today: () => '2026-10-11',
  });
  return { planning, tracking, goal, habit, task };
}

describe('InMemoryLocalTrackingRepository', () => {
  it('tracks pause/resume time, completes the linked task and keeps history snapshots', async () => {
    const { planning, tracking, goal, habit, task } = await fixture([
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T10:10:00.000Z',
      '2026-10-11T10:20:00.000Z',
      '2026-10-11T10:50:00.000Z',
    ]);

    const started = await tracking.startSession({ taskId: task.id });
    expect(started).toMatchObject({
      title: 'Original task',
      taskTitle: 'Original task',
      habitTitle: 'Original habit',
      goalTitle: 'Original goal',
      plannedMinutes: 45,
      status: 'RUNNING',
    });
    await expect(tracking.startSession({ title: 'Second' })).rejects.toBeInstanceOf(
      LocalSessionAlreadyActiveError,
    );

    const paused = await tracking.pauseSession(started.id);
    expect(paused).toMatchObject({ focusedSeconds: 600, pausedAt: paused.updatedAt });
    const resumed = await tracking.resumeSession(started.id);
    expect(resumed).toMatchObject({ focusedSeconds: 600, pausedAt: null });
    const completed = await tracking.completeSession(started.id, {
      resultNote: 'Shipped locally',
      completeTask: true,
    });
    expect(completed).toMatchObject({
      focusedSeconds: 2400,
      durationMinutes: 40,
      resultNote: 'Shipped locally',
      status: 'COMPLETED',
    });
    expect(await planning.getTask(task.id)).toMatchObject({ status: 'COMPLETED' });

    await planning.updateTask(task.id, { title: 'Renamed task' });
    await planning.updateHabit(habit.id, { title: 'Renamed habit' });
    await planning.updateGoal(goal.id, { title: 'Renamed goal' });
    expect((await tracking.listSessions())[0]).toMatchObject({
      taskTitle: 'Original task',
      habitTitle: 'Original habit',
      goalTitle: 'Original goal',
    });
    await expect(tracking.pauseSession(started.id)).rejects.toBeInstanceOf(
      LocalSessionNotActiveError,
    );
  });

  it('advances Pomodoro phases and counts only focus time', async () => {
    const { tracking } = await fixture([
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T10:25:00.000Z',
      '2026-10-11T10:30:00.000Z',
      '2026-10-11T10:55:00.000Z',
      '2026-10-11T11:00:00.000Z',
    ]);
    const session = await tracking.startSession({ mode: 'POMODORO', cyclesBeforeLongBreak: 2 });

    expect(await tracking.advanceSessionPhase(session.id)).toMatchObject({
      currentPhase: 'SHORT_BREAK',
      completedFocusCycles: 1,
      focusedSeconds: 1500,
    });
    expect(await tracking.advanceSessionPhase(session.id)).toMatchObject({
      currentPhase: 'FOCUS',
      focusedSeconds: 1500,
    });
    expect(await tracking.advanceSessionPhase(session.id)).toMatchObject({
      currentPhase: 'LONG_BREAK',
      completedFocusCycles: 2,
      focusedSeconds: 3000,
    });
    expect(await tracking.completeSession(session.id)).toMatchObject({
      durationMinutes: 50,
      focusedSeconds: 3000,
    });
  });

  it('allows manual history while a timer runs and frees the slot after abandon', async () => {
    const { tracking, task } = await fixture([
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T11:00:00.000Z',
      '2026-10-11T11:01:00.000Z',
      '2026-10-11T11:02:00.000Z',
    ]);
    const active = await tracking.startSession({ taskId: task.id });
    const manual = await tracking.createManualSession({
      taskId: task.id,
      startedAt: '2026-10-11T09:00:00.000Z',
      durationMinutes: 30,
      resultNote: 'Earlier work',
    });
    expect(manual).toMatchObject({
      trackingMethod: 'MANUAL',
      durationMinutes: 30,
      focusedSeconds: 1800,
      endedAt: '2026-10-11T09:30:00.000Z',
      status: 'COMPLETED',
    });
    expect(await tracking.getActiveSession()).toMatchObject({ id: active.id });
    expect(await tracking.abandonSession(active.id)).toMatchObject({ status: 'ABANDONED' });
    expect(await tracking.startSession({ title: 'New timer' })).toMatchObject({
      status: 'RUNNING',
    });
  });

  it('logs work for an earlier local day and keeps a corrected timer duration', async () => {
    // 15:00 in Almaty on 11 October, then a timer from 15:00 to 18:00.
    const { tracking } = await fixture([
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T13:00:00.000Z',
    ]);

    await expect(
      tracking.createManualSession({ localDate: '2026-10-10', durationMinutes: 45 }),
    ).resolves.toMatchObject({ startedAt: '2026-10-10T09:15:00.000Z', endedAt: '2026-10-10T10:00:00.000Z' });
    await expect(
      tracking.createManualSession({ localDate: '2026-10-12', durationMinutes: 10 }),
    ).rejects.toThrow(InvalidLocalTrackingDataError);

    const session = await tracking.startSession({});
    await expect(tracking.completeSession(session.id, { durationMinutes: 40 })).resolves.toMatchObject({
      durationMinutes: 40,
      focusedSeconds: 3 * 60 * 60,
    });

    // A timer forgotten open >24h clamps auto-measured durationMinutes to 1440 instead of failing CHECK (FIX002).
    const longRun = await fixture(['2026-10-11T08:00:00.000Z', '2026-10-13T10:00:00.000Z']);
    const forgotten = await longRun.tracking.startSession({});
    await expect(longRun.tracking.completeSession(forgotten.id, {})).resolves.toMatchObject({
      durationMinutes: 1440,
      status: 'COMPLETED',
    });
  });

  it('corrects and deletes logged work; the habit day follows it', async () => {
    const { tracking, habit } = await fixture(['2026-10-11T12:00:00.000Z']);
    // 09:00 in Almaty on 11 October; a typo of 310 instead of 31 minutes.
    const session = await tracking.createManualSession({ habitId: habit.id, startedAt: '2026-10-11T04:00:00.000Z', durationMinutes: 310 });

    await tracking.editSession(session.id, { durationMinutes: 31 });
    expect((await tracking.listSessions())[0]).toMatchObject({
      startedAt: '2026-10-11T04:00:00.000Z',
      endedAt: '2026-10-11T04:31:00.000Z',
      durationMinutes: 31,
    });
    expect(await tracking.listHabitEntries(habit.id)).toEqual([
      expect.objectContaining({ localDate: '2026-10-11', status: 'MINIMUM', value: 31 }),
    ]);
    await expect(tracking.editSession(session.id, { localDate: '2026-10-10' })).resolves.toMatchObject({
      startedAt: '2026-10-10T04:00:00.000Z',
    });
    expect(await tracking.listHabitEntries(habit.id)).toEqual([
      expect.objectContaining({ localDate: '2026-10-10', status: 'MINIMUM', value: 31 }),
    ]);

    await tracking.deleteSession(session.id);
    expect(await tracking.listSessions()).toEqual([]);
    expect(await tracking.listHabitEntries(habit.id)).toEqual([]);
  });

  it('upserts and validates habit entries without mutating older values on habit edits', async () => {
    const { planning, tracking, habit } = await fixture([
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T10:01:00.000Z',
      '2026-10-11T10:02:00.000Z',
      '2026-10-11T10:03:00.000Z',
    ]);
    const minimum = await tracking.upsertHabitEntry({
      habitId: habit.id,
      localDate: '2026-10-10',
      status: 'MINIMUM',
      value: 20,
      note: 'Small step',
    });
    const done = await tracking.upsertHabitEntry({
      habitId: habit.id,
      localDate: '2026-10-10',
      status: 'DONE',
      value: 60,
      note: 'Finished',
    });
    expect(done.id).toBe(minimum.id);
    expect(done.createdAt).toBe(minimum.createdAt);
    expect(done.updatedAt).not.toBe(minimum.updatedAt);

    await planning.updateHabit(habit.id, { normalTarget: 90, minimumTarget: 30 });
    expect(await tracking.listHabitEntries(habit.id)).toEqual([done]);

    await expect(
      tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-12',
        status: 'DONE',
        value: 90,
      }),
    ).rejects.toBeInstanceOf(InvalidLocalTrackingDataError);
    // A skip may go without a reason (UXB013).
    await expect(
      tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-11',
        status: 'SKIPPED',
      }),
    ).resolves.toMatchObject({ status: 'SKIPPED', skipReason: null });
    await expect(
      tracking.listHabitEntries(habit.id, { from: '2026-10-11', to: '2026-10-10' }),
    ).rejects.toBeInstanceOf(InvalidLocalTrackingDataError);
  });

  it('requires measured values and enforces skip semantics', async () => {
    const { tracking, habit } = await fixture([
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T10:01:00.000Z',
      '2026-10-11T10:02:00.000Z',
    ]);
    await expect(
      tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-11',
        status: 'DONE',
      }),
    ).rejects.toBeInstanceOf(InvalidLocalTrackingDataError);
    const skipped = await tracking.upsertHabitEntry({
      habitId: habit.id,
      localDate: '2026-10-11',
      status: 'SKIPPED',
      skipReason: 'NO_TIME',
    });
    expect(skipped).toMatchObject({ value: null, skipReason: 'NO_TIME' });
    await expect(
      tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-11',
        status: 'DONE',
        value: 60,
        skipReason: 'NO_TIME',
      }),
    ).rejects.toBeInstanceOf(InvalidLocalTrackingDataError);
  });
});
