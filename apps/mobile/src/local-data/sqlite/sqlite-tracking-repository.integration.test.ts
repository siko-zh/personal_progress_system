import { createTestLocalData } from '../testing/test-local-data';

describe('SqliteLocalTrackingRepository integration', () => {
  it('selects sessions and entries by range on the real schema', async () => {
    const data = await createTestLocalData({ now: '2026-09-22T12:00:00.000Z' });
    const { planning, tracking } = data.repositories;
    data.useIds('habit-1');
    await planning.createHabit({
      title: 'Read',
      measurementType: 'BOOLEAN',
      frequencyType: 'DAILY',
    });
    await tracking.createManualSession({ startedAt: '2026-09-20T23:30:00Z', durationMinutes: 20 });
    await tracking.createManualSession({ startedAt: '2026-09-21T08:00:00.000Z', durationMinutes: 30 });
    await tracking.createManualSession({ startedAt: '2026-09-22T08:00:00.000Z', durationMinutes: 40 });
    await tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: '2026-09-20', status: 'DONE' });
    await tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: '2026-09-21', status: 'DONE' });

    const sessions = await tracking.listSessionsBetween(
      '2026-09-21T00:00:00.000Z',
      '2026-09-22T00:00:00.000Z',
    );
    const entries = await tracking.listAllHabitEntries({ from: '2026-09-21', to: '2026-09-22' });

    expect(sessions.map((session) => session.durationMinutes)).toEqual([30]);
    // Manual starts are stored canonically so range queries compare correctly.
    expect((await tracking.listSessions()).at(-1)?.startedAt).toBe('2026-09-20T23:30:00.000Z');
    expect(entries.map((entry) => entry.localDate)).toEqual(['2026-09-21']);
    await expect(
      tracking.listSessionsBetween('2026-09-23T00:00:00.000Z', '2026-09-22T00:00:00.000Z'),
    ).rejects.toThrow('Range start cannot be after range end');
  });

  it('records habit revisions without rewriting entries and keeps tasks consistent', async () => {
    const data = await createTestLocalData({ now: '2026-09-22T12:00:00.000Z' });
    const { planning, tracking } = data.repositories;
    data.useIds('habit-1', 'task-1');
    await planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
    });
    await planning.createTask({ title: 'Kafka', habitId: 'habit-1' });
    await tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'DONE',
      value: 60,
    });

    await planning.updateHabit('habit-1', { normalTarget: 90 });
    await planning.updateHabit('habit-1', { normalTarget: 90, title: 'Java' });
    await planning.updateHabit('habit-1', { title: 'Java backend' }, 'AI_PROPOSAL_CONFIRMED');

    expect(await planning.listHabitRevisions('habit-1')).toEqual([
      expect.objectContaining({ version: 1, changedFields: ['normalTarget'], source: 'USER_UI' }),
      expect.objectContaining({
        version: 2,
        changedFields: ['title'],
        previousValues: { title: 'Java' },
        newValues: { title: 'Java backend' },
        source: 'AI_PROPOSAL_CONFIRMED',
      }),
    ]);
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ status: 'DONE', value: 60 }),
    ]);

    await planning.updateTask('task-1', { status: 'COMPLETED' });
    expect(await planning.getTask('task-1')).toMatchObject({
      completedAt: '2026-09-22T12:00:00.000Z',
    });
    await planning.updateTask('task-1', { status: 'SKIPPED', skipReason: 'TIRED' });
    expect(await planning.getTask('task-1')).toMatchObject({
      completedAt: null,
      skipReason: 'TIRED',
    });
    await expect(
      planning.updateTask('task-1', { status: 'SKIPPED', skipReason: 'BORED' }),
    ).rejects.toThrow('Skip reason is not supported');
  });
});

describe('habit entries follow recorded work', () => {
  async function seedTimeHabit() {
    const data = await createTestLocalData({ now: '2026-09-22T20:00:00.000Z', timezone: 'Europe/Prague' });
    data.useIds('habit-1');
    await data.repositories.planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
    });
    return data;
  }

  it('marks the minimum, then done, on the local day of the work and never lowers it', async () => {
    const data = await seedTimeHabit();
    const { tracking } = data.repositories;

    // 23:30 Prague on 21 September is 21:30 UTC.
    await tracking.createManualSession({ habitId: 'habit-1', startedAt: '2026-09-21T21:30:00.000Z', durationMinutes: 25 });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-21', status: 'MINIMUM', value: 25 }),
    ]);

    await tracking.createManualSession({ habitId: 'habit-1', startedAt: '2026-09-21T08:00:00.000Z', durationMinutes: 40 });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-21', status: 'DONE', value: 65 }),
    ]);

    // Five minutes today reach no target, so no entry is invented for the 22nd.
    const session = await tracking.startSession({ habitId: 'habit-1' });
    data.advanceMinutes(5);
    await tracking.completeSession(session.id);
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-21', status: 'DONE', value: 65 }),
    ]);
  });

  it('keeps a skip only while no target was reached, and can undo it', async () => {
    const data = await seedTimeHabit();
    const { tracking } = data.repositories;
    await tracking.createManualSession({ habitId: 'habit-1', startedAt: '2026-09-22T08:00:00.000Z', durationMinutes: 10 });

    await tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: '2026-09-22', status: 'SKIPPED', skipReason: 'TIRED' });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ status: 'SKIPPED', skipReason: 'TIRED', value: null }),
    ]);

    await tracking.createManualSession({ habitId: 'habit-1', startedAt: '2026-09-22T09:00:00.000Z', durationMinutes: 15 });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ status: 'MINIMUM', value: 25, skipReason: null }),
    ]);

    // A later skip cannot hide the minimum that is already done.
    await tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: '2026-09-22', status: 'SKIPPED', skipReason: 'OTHER' });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ status: 'MINIMUM', value: 25, skipReason: null }),
    ]);

    await tracking.deleteHabitEntry('habit-1', '2026-09-22');
    expect(await tracking.listHabitEntries('habit-1')).toEqual([]);
    expect(await tracking.listSessions()).toHaveLength(2);
    await expect(tracking.deleteHabitEntry('habit-1', '22.09.2026')).rejects.toThrow('YYYY-MM-DD');
  });
});

describe('correcting recorded work', () => {
  async function seedLoggedWork() {
    // 22:00 in Prague on 22 September.
    const data = await createTestLocalData({ now: '2026-09-22T20:00:00.000Z', timezone: 'Europe/Prague' });
    data.useIds('habit-1');
    await data.repositories.planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
    });
    // A typo: 310 minutes instead of 31.
    const session = await data.repositories.tracking.createManualSession({
      habitId: 'habit-1',
      startedAt: '2026-09-22T08:00:00.000Z',
      durationMinutes: 310,
    });
    return { data, session };
  }

  it('lowers the day the typo raised and moves work to another day', async () => {
    const { data, session } = await seedLoggedWork();
    const { tracking } = data.repositories;
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-22', status: 'DONE', value: 310 }),
    ]);

    await expect(tracking.editSession(session.id, { durationMinutes: 31, resultNote: '  Filters  ' })).resolves.toMatchObject({
      durationMinutes: 31,
      resultNote: 'Filters',
    });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-22', status: 'MINIMUM', value: 31 }),
    ]);

    // Same time of day on the 21st; the 22nd keeps no work and no entry.
    await expect(tracking.editSession(session.id, { localDate: '2026-09-21' })).resolves.toMatchObject({
      startedAt: '2026-09-21T08:00:00.000Z',
    });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-21', status: 'MINIMUM', value: 31 }),
    ]);
    await expect(tracking.editSession(session.id, { localDate: '2026-09-23' })).rejects.toThrow('Session cannot start in the future.');
    await expect(tracking.editSession(session.id, { durationMinutes: 0 })).rejects.toThrow('between 1 and 1440');
  });

  it('deletes work, its day follows, a manual mark stays', async () => {
    const { data, session } = await seedLoggedWork();
    const { tracking } = data.repositories;

    await tracking.deleteSession(session.id);
    expect(await tracking.listSessions()).toEqual([]);
    expect(await tracking.listHabitEntries('habit-1')).toEqual([]);

    // A day marked by hand is not undone by removing other work.
    const other = await tracking.createManualSession({ habitId: 'habit-1', startedAt: '2026-09-22T09:00:00.000Z', durationMinutes: 5 });
    await tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: '2026-09-22', status: 'DONE', value: 60 });
    await tracking.deleteSession(other.id);
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ status: 'DONE', value: 60 }),
    ]);

    const running = await tracking.startSession({ habitId: 'habit-1' });
    await expect(tracking.deleteSession(running.id)).rejects.toThrow('Only finished work can be deleted.');
    await expect(tracking.editSession(running.id, { durationMinutes: 5 })).rejects.toThrow('Only finished work can be corrected.');
  });
});

describe('work logged afterwards', () => {
  it('places manual work on the chosen local day and never on the day before', async () => {
    // 22:00 in Prague on 22 September.
    const data = await createTestLocalData({ now: '2026-09-22T20:00:00.000Z', timezone: 'Europe/Prague' });
    const { tracking } = data.repositories;

    await expect(
      tracking.createManualSession({ localDate: '2026-09-21', durationMinutes: 45 }),
    ).resolves.toMatchObject({ startedAt: '2026-09-21T19:15:00.000Z', endedAt: '2026-09-21T20:00:00.000Z' });
    await expect(
      tracking.createManualSession({ localDate: '2026-09-23', durationMinutes: 10 }),
    ).rejects.toThrow('Session cannot start in the future.');
    await expect(
      tracking.createManualSession({ localDate: '2026-02-30', durationMinutes: 10 }),
    ).rejects.toThrow('Session day must be a valid date.');

    // 00:20 on 23 September: an hour logged for today starts at local midnight.
    data.setNow('2026-09-22T22:20:00.000Z');
    await expect(tracking.createManualSession({ durationMinutes: 60 })).resolves.toMatchObject({
      startedAt: '2026-09-22T22:00:00.000Z',
    });
    expect(await tracking.listSessions()).toHaveLength(2);
  });

  it('keeps a corrected timer duration and counts it for the habit day', async () => {
    const data = await createTestLocalData({ now: '2026-09-22T08:00:00.000Z' });
    const { planning, tracking } = data.repositories;
    data.useIds('habit-1');
    await planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
    });

    const session = await tracking.startSession({ habitId: 'habit-1' });
    data.advanceMinutes(180);
    await expect(tracking.completeSession(session.id, { durationMinutes: 0 })).rejects.toThrow(
      'between 1 and 1440',
    );
    expect(await tracking.getActiveSession()).toMatchObject({ id: session.id });

    await expect(tracking.completeSession(session.id, { durationMinutes: 25 })).resolves.toMatchObject({
      status: 'COMPLETED',
      durationMinutes: 25,
      focusedSeconds: 180 * 60,
    });
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-22', status: 'MINIMUM', value: 25 }),
    ]);
  });
});
