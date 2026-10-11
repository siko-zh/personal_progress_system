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
