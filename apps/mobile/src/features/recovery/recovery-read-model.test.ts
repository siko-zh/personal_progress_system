import { createTestLocalData } from '@/local-data/testing/test-local-data';
import { loadRecoveryPlan, loadRecoveryStatus } from './recovery-read-model';

const NOW = '2026-09-22T12:00:00.000Z';

async function seedWorkspace() {
  const data = await createTestLocalData({ now: NOW });
  data.useIds('habit-1');
  await data.repositories.planning.createHabit({
    title: 'Study Java',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  return data;
}

async function workedEarlier(data: Awaited<ReturnType<typeof seedWorkspace>>) {
  for (const day of ['2026-09-10', '2026-09-11', '2026-09-12']) {
    await data.repositories.tracking.createManualSession({
      startedAt: `${day}T10:00:00.000Z`,
      durationMinutes: 20,
    });
  }
}

describe('recovery read model', () => {
  it('suggests minimum habit steps after the pace dropped', async () => {
    const data = await seedWorkspace();
    await workedEarlier(data);

    expect(await loadRecoveryStatus(data)).toEqual({ active: true, reasons: expect.arrayContaining(['LOW_MOMENTUM']) });
    expect(await loadRecoveryPlan(data)).toEqual({
      totalMinutes: 20,
      items: [{ habitId: 'habit-1', title: 'Study Java', minutes: 20 }],
    });
  });

  it('stays quiet without enough history to judge the pace', async () => {
    const data = await seedWorkspace();

    expect(await loadRecoveryStatus(data)).toEqual({ active: false, reasons: [] });
  });

  it('stays quiet once today kept the minimum', async () => {
    const data = await seedWorkspace();
    await workedEarlier(data);
    await data.repositories.tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'MINIMUM',
      value: 20,
    });

    expect(await loadRecoveryStatus(data)).toEqual({ active: false, reasons: [] });
  });
});
