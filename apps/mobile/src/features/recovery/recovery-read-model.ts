import type { LocalDataContext } from '@/local-data/bootstrap';
import { newestFirst } from '@/local-data/ordering';
import { isActiveDay } from '@/local-data/progress/activity';
import { personalBaseline } from '@/local-data/progress/analytics';
import { activeGoalCount, loadEvidence, localToday } from '@/local-data/progress/evidence';
import { MOMENTUM_ALGORITHM, momentumForDate } from '@/local-data/progress/momentum';
import { addDays, localDateOf } from '@/local-data/time';
import type { RecoveryPlanDto, RecoveryStatusDto } from './use-recovery';

/** Recovery activation thresholds (spec §7.2), ported from the backend defaults. */
export const RECOVERY_RULES = Object.freeze({
  momentumThreshold: 40,
  windowDays: 3,
  baselineRatio: 0.5,
  skippedTasksThreshold: 3,
  minActiveDays: 3,
  maxPlanItems: 3,
});

/**
 * Recovery suggests a smaller next step instead of guilt. It stays quiet on a
 * day that already kept the minimum, and low-momentum needs enough history.
 */
export async function loadRecoveryStatus(context: LocalDataContext): Promise<RecoveryStatusDto> {
  const today = await localToday(context);
  const evidence = await loadEvidence(context, {
    from: addDays(today, -(29 + MOMENTUM_ALGORITHM.inactiveLookbackDays)),
    to: today,
  });
  const todayActivity = evidence.activity.get(today);
  if (
    (todayActivity?.workMinutes ?? 0) >= MOMENTUM_ALGORITHM.minimumDayMinutes ||
    (todayActivity?.completedHabits ?? 0) > 0
  ) {
    return { active: false, reasons: [] };
  }

  const reasons: string[] = [];
  const activeDays30 = [...evidence.activity]
    .filter(([date, daily]) => date >= addDays(today, -29) && isActiveDay(daily))
    .length;
  const activeGoals = activeGoalCount(evidence.goals);
  const lowMomentum =
    activeDays30 >= RECOVERY_RULES.minActiveDays &&
    Array.from({ length: RECOVERY_RULES.windowDays }, (_, offset) =>
      momentumForDate(evidence.activity, addDays(today, -offset), activeGoals).score,
    ).every((score) => score < RECOVERY_RULES.momentumThreshold);
  if (lowMomentum) reasons.push('LOW_MOMENTUM');

  const baseline = personalBaseline(evidence.activity, today);
  if (baseline.activeDays > 0) {
    let recentMinutes = 0;
    let recentActive = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      const daily = evidence.activity.get(addDays(today, -offset));
      if (!isActiveDay(daily)) continue;
      recentActive += 1;
      recentMinutes += daily!.workMinutes;
    }
    if (
      recentActive === 0 ||
      recentMinutes / recentActive < baseline.avgDailyMinutes * RECOVERY_RULES.baselineRatio
    ) {
      reasons.push('BELOW_BASELINE');
    }
  }

  const since = addDays(today, -6);
  const skipped = evidence.sources.tasks.filter(
    (task) =>
      task.status === 'SKIPPED' && localDateOf(task.updatedAt, evidence.timezone) >= since,
  ).length;
  if (skipped >= RECOVERY_RULES.skippedTasksThreshold) reasons.push('SKIPPED_TASKS');

  return { active: reasons.length > 0, reasons };
}

/** A lighter plan: up to three active time habits at their minimum target. */
export async function loadRecoveryPlan(context: LocalDataContext): Promise<RecoveryPlanDto> {
  const habits = await context.repositories.planning.listHabits({ active: true });
  const items = newestFirst(habits)
    .filter((habit) => habit.measurementType === 'TIME' && habit.minimumTarget !== null)
    .slice(0, RECOVERY_RULES.maxPlanItems)
    .map((habit) => ({ habitId: habit.id, title: habit.title, minutes: habit.minimumTarget! }));
  return { totalMinutes: items.reduce((sum, item) => sum + item.minutes, 0), items };
}
