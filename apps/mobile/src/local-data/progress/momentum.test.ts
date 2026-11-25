import { buildDailyActivity, emptyActivity, type DailyActivity } from './activity';
import { allocateTime } from './allocation';
import type { LocalGoal, LocalHabit } from '../planning';
import type { LocalHabitEntry, LocalWorkSession } from '../tracking';
import {
  calculateDailyMomentum,
  MOMENTUM_ALGORITHM,
  momentumForDate,
  streakEndingOn,
  trendAverage,
  type DailyMomentumInput,
} from './momentum';

const base: DailyMomentumInput = {
  workMinutes: 0,
  goalsTouchedLast7: 0,
  activeGoals: 0,
  activeDaysLast7: 0,
  inactiveStreakBefore: 0,
  habitDone: false,
  activeToday: false,
};

function activityOf(entries: Record<string, Partial<DailyActivity>>): Map<string, DailyActivity> {
  return new Map(
    Object.entries(entries).map(([date, partial]) => [date, { ...emptyActivity(), ...partial }]),
  );
}

describe('Momentum v1.1 (docs/analytics/momentum-spec.md)', () => {
  it('reproduces the §6 example: 150 min, 1 of 3 tracks this week, 5/7 days → 60', () => {
    const momentum = calculateDailyMomentum({
      ...base,
      workMinutes: 150,
      goalsTouchedLast7: 1,
      activeGoals: 3,
      activeDaysLast7: 5,
      inactiveStreakBefore: 0,
      activeToday: true,
    });

    expect(momentum.workScore).toBeCloseTo(31.25, 2);
    expect(momentum.goalScore).toBeCloseTo(8.33, 2);
    expect(momentum.consistencyScore).toBeCloseTo(10.71, 2);
    expect(momentum.recoveryScore).toBe(10);
    expect(momentum.score).toBe(60);
    expect(momentum.minimumDayMaintained).toBe(true);
    expect(momentum.algorithmVersion).toBe('1.1');
  });

  it('caps work at 240 minutes and goal coverage at all active goals', () => {
    const momentum = calculateDailyMomentum({
      ...base,
      workMinutes: 600,
      goalsTouchedLast7: 5,
      activeGoals: 2,
      activeDaysLast7: 9,
      activeToday: true,
    });

    expect(momentum.workScore).toBe(MOMENTUM_ALGORITHM.workWeight);
    expect(momentum.goalScore).toBe(MOMENTUM_ALGORITHM.goalWeight);
    expect(momentum.consistencyScore).toBe(MOMENTUM_ALGORITHM.consistencyWeight);
    expect(momentum.score).toBe(100);
  });

  it('gives an empty day zero without dividing by missing goals', () => {
    expect(calculateDailyMomentum(base)).toMatchObject({
      score: 0,
      goalScore: 0,
      recoveryScore: 0,
      minimumDayMaintained: false,
    });
  });

  it('applies the recovery ladder only on an active day', () => {
    const afterOneMiss = calculateDailyMomentum({ ...base, activeToday: true, inactiveStreakBefore: 1 });
    const afterFiveMisses = calculateDailyMomentum({ ...base, activeToday: true, inactiveStreakBefore: 5 });
    const inactive = calculateDailyMomentum({ ...base, inactiveStreakBefore: 1 });

    expect(afterOneMiss.recoveryScore).toBe(8);
    expect(afterFiveMisses.recoveryScore).toBe(0);
    expect(inactive.recoveryScore).toBe(0);
  });

  it('keeps a minimum day through a habit or 60 minutes without inflating the score', () => {
    expect(calculateDailyMomentum({ ...base, habitDone: true, activeToday: true }).minimumDayMaintained).toBe(true);
    expect(calculateDailyMomentum({ ...base, workMinutes: 59, activeToday: true }).minimumDayMaintained).toBe(false);
    expect(calculateDailyMomentum({ ...base, workMinutes: 60, activeToday: true }).minimumDayMaintained).toBe(true);
  });

  it('averages trends over the available history only', () => {
    expect(trendAverage([], 7)).toBe(0);
    expect(trendAverage([40], 7)).toBe(40);
    expect(trendAverage([80, 80, 80, 80, 80, 80, 0], 7)).toBeCloseTo(68.57, 2);
    expect(trendAverage([10, 20, 30, 40, 50, 60, 70, 80], 7)).toBe(50);
  });

  it('derives consistency, recovery and streak from daily activity', () => {
    const activity = activityOf({
      '2026-09-15': { workMinutes: 30 },
      '2026-09-16': { completedHabits: 1 },
      '2026-09-17': { completedTasks: 1 },
      '2026-09-19': { workMinutes: 120, goals: new Set(['goal-1']) },
    });

    const momentum = momentumForDate(activity, '2026-09-19', new Set(['goal-1', 'goal-2']));

    // 4 active days of 7, one missed day before → recovery 8, half the goals touched.
    expect(momentum.consistencyScore).toBeCloseTo((15 * 4) / 7, 5);
    expect(momentum.recoveryScore).toBe(8);
    expect(momentum.goalScore).toBe(12.5);
    expect(streakEndingOn(activity, '2026-09-19')).toBe(1);
    expect(streakEndingOn(activity, '2026-09-17')).toBe(3);
    expect(streakEndingOn(activity, '2026-09-18')).toBe(0);
  });

  it('reproduces the §10 example: one track today, three this week → 56 instead of 39', () => {
    // 3 active tracks: Java on Monday, Diploma on Tuesday, English on Wednesday,
    // only Diploma for 60 minutes on Thursday; Monday–Thursday active.
    const activity = activityOf({
      '2026-09-14': { workMinutes: 45, goals: new Set(['java']) },
      '2026-09-15': { workMinutes: 30, goals: new Set(['diploma']) },
      '2026-09-16': { workMinutes: 30, goals: new Set(['english']) },
      '2026-09-17': { workMinutes: 60, goals: new Set(['diploma']) },
    });

    const momentum = momentumForDate(activity, '2026-09-17', new Set(['java', 'diploma', 'english']));

    expect(momentum.workScore).toBe(12.5);
    expect(momentum.goalScore).toBe(25);
    expect(momentum.consistencyScore).toBeCloseTo((15 * 4) / 7, 5);
    expect(momentum.recoveryScore).toBe(10);
    expect(momentum.score).toBe(56);
  });

  it('gives no track coverage on an inactive day, even after a full week', () => {
    const activity = activityOf({
      '2026-09-14': { workMinutes: 45, goals: new Set(['java']) },
      '2026-09-15': { workMinutes: 30, goals: new Set(['diploma']) },
    });

    expect(momentumForDate(activity, '2026-09-16', new Set(['java', 'diploma'])).goalScore).toBe(0);
    expect(calculateDailyMomentum({ ...base, goalsTouchedLast7: 2, activeGoals: 2 }).goalScore).toBe(0);
  });

  it('counts tracks over exactly seven calendar days, today included', () => {
    const activity = activityOf({
      '2026-09-10': { workMinutes: 30, goals: new Set(['java']) },
      '2026-09-11': { workMinutes: 30, goals: new Set(['english']) },
      '2026-09-17': { workMinutes: 30, goals: new Set(['diploma']) },
    });
    const tracks = new Set(['java', 'diploma', 'english']);

    // On the 17th the window is 11th–17th: English and Diploma, not Java from the 10th.
    expect(momentumForDate(activity, '2026-09-17', tracks).goalScore).toBeCloseTo((25 * 2) / 3, 5);
  });

  it('ignores archived goals in both coverage numerator and denominator', () => {
    const activity = activityOf({
      '2026-09-19': { workMinutes: 30, goals: new Set(['goal-archived']) },
    });

    // Work on a goal archived later no longer counts as coverage of the active goal.
    expect(momentumForDate(activity, '2026-09-19', new Set(['goal-1'])).goalScore).toBe(0);
    expect(momentumForDate(activity, '2026-09-19', new Set()).goalScore).toBe(0);
  });

  it('credits a track in daily activity on DONE/MINIMUM habit entries and aligns allocateTime with session.goalId (FIX001)', () => {
    const habit = {
      id: 'h-bool',
      goalId: 'g-health',
      areaId: null,
    } as LocalHabit;
    const entry = {
      id: 'e-1',
      habitId: 'h-bool',
      localDate: '2026-09-19',
      status: 'MINIMUM',
    } as LocalHabitEntry;
    const directSession = {
      id: 's-1',
      goalId: 'g-direct',
      taskId: null,
      habitId: null,
      status: 'COMPLETED',
      startedAt: '2026-09-19T09:00:00.000Z',
      durationMinutes: 45,
      resultNote: 'Done',
    } as LocalWorkSession;
    const sources = {
      sessions: [directSession],
      tasks: [],
      entries: [entry],
      habits: [habit],
      areas: [],
    };
    const activity = buildDailyActivity(sources, 'UTC', '2026-09-19', '2026-09-19');
    expect(activity.get('2026-09-19')?.goals).toEqual(new Set(['g-health', 'g-direct']));
    expect(
      momentumForDate(activity, '2026-09-19', new Set(['g-health', 'g-direct'])).goalScore,
    ).toBe(25);

    const allocation = allocateTime(
      sources,
      [{ id: 'g-direct', title: 'Direct Track' } as LocalGoal],
      'UTC',
      '2026-09-19',
      '2026-09-19',
    );
    expect(allocation).toEqual([
      expect.objectContaining({ goalId: 'g-direct', goalTitle: 'Direct Track', workMinutes: 45 }),
    ]);
  });
});
