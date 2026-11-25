import { createTestLocalData } from '@/local-data/testing/test-local-data';
import { loadHistory } from './history-read-model';
import { loadHeatmap, loadMomentumDetail } from './progress-read-model';

describe('local progress read models', () => {
  it('attributes late-evening work to the local day of the workspace timezone', async () => {
    const data = await createTestLocalData({
      now: '2026-09-22T10:00:00.000Z',
      timezone: 'Europe/Prague',
    });
    // 23:30 Prague on 21 September is still 21:30 UTC.
    await data.repositories.tracking.createManualSession({
      startedAt: '2026-09-21T21:30:00.000Z',
      durationMinutes: 150,
    });
    // 00:30 Prague on 21 September is 22:30 UTC on the 20th.
    await data.repositories.tracking.createManualSession({
      startedAt: '2026-09-20T22:30:00.000Z',
      durationMinutes: 30,
    });

    const heatmap = await loadHeatmap(data, { from: '2026-09-19', metric: 'WORK_MINUTES' });

    expect(heatmap.days.map((day) => [day.date, day.value])).toEqual([
      ['2026-09-19', 0],
      ['2026-09-20', 0],
      ['2026-09-21', 180],
      ['2026-09-22', 0],
    ]);
    expect(heatmap.metric).toBe('WORK_MINUTES');
  });

  it('reports the Momentum breakdown and the algorithm version', async () => {
    const data = await createTestLocalData({ now: '2026-09-22T18:00:00.000Z' });
    const { planning, tracking } = data.repositories;
    const goal = await planning.createGoal({ title: 'Backend' });
    await planning.createGoal({ title: 'English' });
    await planning.createGoal({ title: 'Training' });
    const area = await planning.createArea({ goalId: goal.id, title: 'Java' });
    const task = await planning.createTask({ title: 'Kafka', areaId: area.id });
    for (const day of ['2026-09-16', '2026-09-17', '2026-09-18', '2026-09-19']) {
      await tracking.createManualSession({ startedAt: `${day}T08:00:00.000Z`, durationMinutes: 30 });
    }
    await tracking.createManualSession({
      taskId: task.id,
      startedAt: '2026-09-22T08:00:00.000Z',
      durationMinutes: 150,
    });

    const momentum = await loadMomentumDetail(data);

    // Spec example inputs (150 min, 1 of 3 tracks this week, 5 of 7 active days), but the
    // 20th and 21st were missed → recovery 10 − 2 × 2 = 6.
    expect(momentum.breakdown.workScore).toBeCloseTo(31.25, 2);
    expect(momentum.breakdown.goalScore).toBeCloseTo(8.33, 2);
    expect(momentum.breakdown.consistencyScore).toBeCloseTo(10.71, 2);
    expect(momentum.breakdown.recoveryScore).toBe(6);
    expect(momentum.score).toBe(56);
    expect(momentum.minimumDayMaintained).toBe(true);
    expect(momentum.algorithmVersion).toBe('1.1');
  });

  it('rejects inverted and oversized heatmap ranges', async () => {
    const data = await createTestLocalData({ now: '2026-09-22T10:00:00.000Z' });

    await expect(loadHeatmap(data, { from: '2026-09-20', to: '2026-12-01' })).resolves.toMatchObject({
      from: '2026-09-20',
      to: '2026-09-22',
    });
    await expect(loadHeatmap(data, { from: '2026-09-22', to: '2026-09-01' })).rejects.toThrow(
      'Range start cannot be after range end',
    );
    await expect(loadHeatmap(data, { from: '2025-01-01' })).rejects.toThrow('cannot exceed 366');
  });

  it('splits the history baseline into earlier and recent productive days', async () => {
    const data = await createTestLocalData({ now: '2026-09-22T10:00:00.000Z' });
    await data.repositories.tracking.createManualSession({
      startedAt: '2026-07-01T08:00:00.000Z',
      durationMinutes: 60,
    });
    await data.repositories.tracking.createManualSession({
      startedAt: '2026-09-10T08:00:00.000Z',
      durationMinutes: 120,
    });

    const history = await loadHistory(data, 'THREE_MONTHS');

    expect(history).toMatchObject({
      from: '2026-06-22',
      to: '2026-09-22',
      workMinutes: 180,
      sessions: 2,
      baseline: { thenAvgMinutes: 60, nowAvgMinutes: 120 },
      byArea: [expect.objectContaining({ areaId: null, goalId: null, workMinutes: 180 })],
    });

    // ALL range includes backdated work logged before workspace creation (FIX001).
    const allHistory = await loadHistory(data, 'ALL');
    expect(allHistory).toMatchObject({
      from: '2026-07-01',
      to: '2026-09-22',
      workMinutes: 180,
      sessions: 2,
    });
  });
});
