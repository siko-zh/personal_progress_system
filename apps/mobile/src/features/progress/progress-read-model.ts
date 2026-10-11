import type { LocalDataContext } from '@/local-data/bootstrap';
import { emptyActivity } from '@/local-data/progress/activity';
import {
  activeGoalCount,
  loadEvidence,
  localToday,
  momentumWindow,
  summarizeMomentum,
} from '@/local-data/progress/evidence';
import { MOMENTUM_ALGORITHM, momentumForDate } from '@/local-data/progress/momentum';
import { addDays, daysBetween } from '@/local-data/time';
import type { HeatmapDayDto, HeatmapDto } from './use-history';
import type { MomentumDetailDto } from './use-momentum';

export const HEATMAP_DEFAULT_DAYS = 180;
export const HEATMAP_MAX_DAYS = 366;

/** Local equivalent of the former `GET /progress/momentum`. */
export async function loadMomentumDetail(context: LocalDataContext): Promise<MomentumDetailDto> {
  const today = await localToday(context);
  const summary = summarizeMomentum(await loadEvidence(context, momentumWindow(today)));
  return {
    date: summary.date,
    score: summary.today.score,
    weekChange: summary.weekChange,
    streak: summary.streak,
    trend7d: summary.trend7d,
    trend14d: summary.trend14d,
    trend30d: summary.trend30d,
    breakdown: {
      workScore: summary.today.workScore,
      goalScore: summary.today.goalScore,
      consistencyScore: summary.today.consistencyScore,
      recoveryScore: summary.today.recoveryScore,
    },
    minimumDayMaintained: summary.today.minimumDayMaintained,
    algorithmVersion: summary.today.algorithmVersion,
  };
}

export class InvalidProgressRangeError extends Error {
  readonly code = 'invalid_progress';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidProgressRangeError';
  }
}

export type HeatmapQuery = {
  from?: string;
  to?: string;
  metric?: HeatmapDto['metric'];
};

/**
 * Contribution graph data (spec §12). Days before the workspace history have
 * no Momentum score; the chosen metric is always reported explicitly.
 */
export async function loadHeatmap(
  context: LocalDataContext,
  query: HeatmapQuery = {},
): Promise<HeatmapDto> {
  const today = await localToday(context);
  const to = query.to && query.to < today ? query.to : today;
  const from = query.from ?? addDays(to, -(HEATMAP_DEFAULT_DAYS - 1));
  if (from > to) throw new InvalidProgressRangeError('Range start cannot be after range end');
  if (daysBetween(from, to) >= HEATMAP_MAX_DAYS) {
    throw new InvalidProgressRangeError(`Heatmap range cannot exceed ${HEATMAP_MAX_DAYS} days`);
  }
  const metric = query.metric ?? 'MOMENTUM';
  const evidence = await loadEvidence(context, {
    from: addDays(from, -MOMENTUM_ALGORITHM.inactiveLookbackDays),
    to,
  });
  const activeGoals = activeGoalCount(evidence.goals);

  const days: HeatmapDayDto[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const daily = evidence.activity.get(date) ?? emptyActivity();
    const tracked = date >= evidence.historyStart;
    const momentum = tracked ? momentumForDate(evidence.activity, date, activeGoals) : null;
    days.push({
      date,
      value: metric === 'MOMENTUM' ? (momentum?.score ?? 0) : daily.workMinutes,
      momentumScore: momentum?.score ?? null,
      workMinutes: daily.workMinutes,
      completedTasks: daily.completedTasks,
      completedHabits: daily.completedHabits,
      minimumDay: momentum?.minimumDayMaintained ?? null,
    });
  }
  return { metric, from, to, days };
}
