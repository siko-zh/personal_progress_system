import { addDays } from '../time';
import { isActiveDay, type DailyActivity } from './activity';

/**
 * Momentum algorithm v1.0 — defined only by docs/analytics/momentum-spec.md.
 * Any change of weights, caps or thresholds requires a new version.
 */
export const MOMENTUM_ALGORITHM = Object.freeze({
  version: '1.0',
  workWeight: 50,
  goalWeight: 25,
  consistencyWeight: 15,
  recoveryWeight: 10,
  workCapMinutes: 240,
  minimumDayMinutes: 60,
  recoveryPenaltyPerDay: 2,
  /** Inactive days inspected before a date (recovery reaches 0 after five). */
  inactiveLookbackDays: 29,
  streakLookbackDays: 366,
});

export type DailyMomentumInput = {
  workMinutes: number;
  goalsTouched: number;
  activeGoals: number;
  activeDaysLast7: number;
  inactiveStreakBefore: number;
  habitDone: boolean;
  activeToday: boolean;
};

export type DailyMomentum = {
  score: number;
  workScore: number;
  goalScore: number;
  consistencyScore: number;
  recoveryScore: number;
  minimumDayMaintained: boolean;
  algorithmVersion: string;
};

export function calculateDailyMomentum(input: DailyMomentumInput): DailyMomentum {
  const algorithm = MOMENTUM_ALGORITHM;
  const workMinutes = Math.max(0, input.workMinutes);
  const activeDays = Math.min(7, Math.max(0, input.activeDaysLast7));
  const inactiveStreak = Math.max(0, input.inactiveStreakBefore);

  const workScore = algorithm.workWeight * Math.min(1, workMinutes / algorithm.workCapMinutes);
  const goalScore =
    input.activeGoals > 0
      ? algorithm.goalWeight * Math.min(1, Math.max(0, input.goalsTouched) / input.activeGoals)
      : 0;
  const consistencyScore = algorithm.consistencyWeight * (activeDays / 7);
  const recoveryScore = input.activeToday
    ? Math.max(0, algorithm.recoveryWeight - algorithm.recoveryPenaltyPerDay * inactiveStreak)
    : 0;
  const minimumDayMaintained = workMinutes >= algorithm.minimumDayMinutes || input.habitDone;
  const score = Math.round(workScore + goalScore + consistencyScore + recoveryScore);

  return {
    score: Math.min(100, Math.max(0, score)),
    workScore,
    goalScore,
    consistencyScore,
    recoveryScore,
    minimumDayMaintained,
    algorithmVersion: algorithm.version,
  };
}

/** Average of the last `window` scores; shorter history averages what exists. */
export function trendAverage(scores: readonly number[], window: number): number {
  if (scores.length === 0 || window <= 0) return 0;
  const relevant = scores.slice(-window);
  return relevant.reduce((sum, score) => sum + score, 0) / relevant.length;
}

/**
 * Momentum of one date from activity that covers the preceding 29 days.
 * Goal coverage counts only goals that are active now: archived goals leave
 * both the numerator and the denominator.
 */
export function momentumForDate(
  activity: ReadonlyMap<string, DailyActivity>,
  date: string,
  activeGoalIds: ReadonlySet<string>,
): DailyMomentum {
  const today = activity.get(date);
  let goalsTouched = 0;
  for (const goalId of today?.goals ?? []) {
    if (activeGoalIds.has(goalId)) goalsTouched += 1;
  }
  let activeDaysLast7 = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    if (isActiveDay(activity.get(addDays(date, -offset)))) activeDaysLast7 += 1;
  }
  let inactiveStreakBefore = 0;
  for (let offset = 1; offset <= MOMENTUM_ALGORITHM.inactiveLookbackDays; offset += 1) {
    if (isActiveDay(activity.get(addDays(date, -offset)))) break;
    inactiveStreakBefore += 1;
  }
  return calculateDailyMomentum({
    workMinutes: today?.workMinutes ?? 0,
    goalsTouched,
    activeGoals: activeGoalIds.size,
    activeDaysLast7,
    inactiveStreakBefore,
    habitDone: (today?.completedHabits ?? 0) > 0,
    activeToday: isActiveDay(today),
  });
}

/** Streak (§5.4): consecutive active days ending on `date`; 0 if inactive. */
export function streakEndingOn(
  activity: ReadonlyMap<string, DailyActivity>,
  date: string,
): number {
  let streak = 0;
  for (let offset = 0; offset <= MOMENTUM_ALGORITHM.streakLookbackDays; offset += 1) {
    if (!isActiveDay(activity.get(addDays(date, -offset)))) break;
    streak += 1;
  }
  return streak;
}
