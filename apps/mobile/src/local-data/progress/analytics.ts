import type { LocalArea, LocalHabit, LocalTask } from '../planning';
import { addDays, isoDayOfWeek, localDateOf, localHourOf, localTimeOf } from '../time';
import type { LocalWorkSession } from '../tracking';
import { countsAsCompletedSession, isActiveDay, sessionGoalId, type DailyActivity } from './activity';

/** Statistical safety rules (spec §8.3): no claim below these thresholds. */
export const ANALYTICS_RULES = Object.freeze({
  patternPeriodDays: 56,
  minObservations: 10,
  minEffectPercent: 15,
  /** Weekly report repeats only strongly supported patterns. */
  weeklyPatternObservations: 20,
  baselinePeriodDays: 28,
  skipReasonPeriodDays: 90,
  maxRecommendations: 3,
  maxResults: 10,
});

export const OBSERVED_ASSOCIATION = 'observed association';

export type Pattern = {
  metric: string;
  condition: string;
  comparison: string;
  observations: number;
  periodDays: number;
  differencePercent: number;
  interpretation: string;
};

export type PersonalBaseline = {
  periodDays: number;
  activeDays: number;
  avgDailyMinutes: number;
  totalMinutes: number;
};

export type BestTime = { startTime: string; endTime: string; workMinutes: number };

const ISO_WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function rate(values: readonly boolean[]): number {
  return values.filter(Boolean).length / values.length;
}

function emit(
  patterns: Pattern[],
  metric: string,
  condition: string,
  comparison: string,
  observations: number,
  difference: number,
): void {
  if (Math.abs(difference) < ANALYTICS_RULES.minEffectPercent) return;
  patterns.push({
    metric,
    condition,
    comparison,
    observations,
    periodDays: ANALYTICS_RULES.patternPeriodDays,
    differencePercent: Math.round(difference * 10) / 10,
    interpretation: OBSERVED_ASSOCIATION,
  });
}

function compareGroups<K, V>(
  groups: ReadonlyMap<K, V[]>,
  compare: (group: V[], rest: V[]) => number | null,
  describe: (key: K) => string,
  metric: string,
  comparison: string,
  patterns: Pattern[],
): void {
  for (const [key, group] of groups) {
    const rest = [...groups].filter(([other]) => other !== key).flatMap(([, values]) => values);
    if (group.length < ANALYTICS_RULES.minObservations || rest.length === 0) continue;
    const difference = compare(group, rest);
    if (difference === null) continue;
    emit(patterns, metric, describe(key), comparison, group.length, difference);
  }
}

function daypart(hour: number): string {
  if (hour >= 5 && hour < 12) return 'MORNING';
  if (hour >= 12 && hour < 18) return 'AFTERNOON';
  if (hour >= 18) return 'EVENING';
  return 'NIGHT';
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const values = map.get(key);
  if (values) values.push(value);
  else map.set(key, [value]);
}

/**
 * X → Y associations over the last 56 days (spec §8): weekday work minutes,
 * daypart and track/area completion rates. Groups need ≥10 observations and a
 * difference of at least 15%; wording never implies causation.
 */
export function detectPatterns(
  sessions: readonly LocalWorkSession[],
  tasks: readonly LocalTask[],
  timezone: string,
  habits: readonly LocalHabit[] = [],
  areas: readonly LocalArea[] = [],
): Pattern[] {
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const habitsById = new Map(habits.map((habit) => [habit.id, habit]));
  const areaGoals = new Map(areas.map((area) => [area.id, area.goalId]));
  const minutesByWeekday = new Map<number, number[]>();
  const completedByDaypart = new Map<string, boolean[]>();
  const completedByArea = new Map<string, boolean[]>();
  const completedByTrack = new Map<string, boolean[]>();

  for (const session of sessions) {
    if (countsAsCompletedSession(session)) {
      const weekday = isoDayOfWeek(localDateOf(session.startedAt, timezone));
      push(minutesByWeekday, weekday, session.durationMinutes ?? 0);
    }
    if (session.status !== 'COMPLETED' && session.status !== 'ABANDONED') continue;
    const completed = session.status === 'COMPLETED';
    push(completedByDaypart, daypart(localHourOf(session.startedAt, timezone)), completed);
    const areaId = session.taskId ? (tasksById.get(session.taskId)?.areaId ?? null) : null;
    if (areaId) push(completedByArea, areaId, completed);
    const goalId = sessionGoalId(session, tasksById, habitsById, areaGoals);
    if (goalId) push(completedByTrack, goalId, completed);
  }

  const patterns: Pattern[] = [];
  const meanDifference = (group: number[], rest: number[]) => {
    const baseline = mean(rest);
    return baseline === 0 ? null : ((mean(group) - baseline) * 100) / baseline;
  };
  const rateDifference = (group: boolean[], rest: boolean[]) => {
    const baseline = rate(rest);
    return baseline === 0 ? null : ((rate(group) - baseline) * 100) / baseline;
  };
  compareGroups(
    minutesByWeekday,
    meanDifference,
    (weekday) => `weekday_${ISO_WEEKDAYS[weekday - 1]}`,
    'work_minutes',
    'other_weekdays',
    patterns,
  );
  compareGroups(
    completedByDaypart,
    rateDifference,
    (part) => `daypart_${part}`,
    'completion_rate',
    'other_dayparts',
    patterns,
  );
  if (completedByTrack.size >= 2) {
    compareGroups(
      completedByTrack,
      rateDifference,
      (goalId) => `track_${goalId}`,
      'completion_rate',
      'other_tracks',
      patterns,
    );
  } else {
    compareGroups(
      completedByArea,
      rateDifference,
      (areaId) => `area_${areaId}`,
      'completion_rate',
      'other_areas',
      patterns,
    );
  }
  return patterns;
}

/** Average minutes per active day over the 28 days ending `today`. */
export function personalBaseline(
  activity: ReadonlyMap<string, DailyActivity>,
  today: string,
): PersonalBaseline {
  const from = addDays(today, -(ANALYTICS_RULES.baselinePeriodDays - 1));
  let activeDays = 0;
  let totalMinutes = 0;
  for (const [date, daily] of activity) {
    if (date < from || date > today || !isActiveDay(daily)) continue;
    activeDays += 1;
    totalMinutes += daily.workMinutes;
  }
  return {
    periodDays: ANALYTICS_RULES.baselinePeriodDays,
    activeDays,
    avgDailyMinutes: activeDays === 0 ? 0 : totalMinutes / activeDays,
    totalMinutes,
  };
}

/** Day with the most focused minutes in [from, to]; earliest wins a tie. */
export function bestDay(
  activity: ReadonlyMap<string, DailyActivity>,
  from: string,
  to: string,
): { date: string; workMinutes: number } | null {
  let best: { date: string; workMinutes: number } | null = null;
  for (const [date, daily] of [...activity].sort(([left], [right]) => left.localeCompare(right))) {
    if (date < from || date > to) continue;
    if (daily.workMinutes > (best?.workMinutes ?? 0)) best = { date, workMinutes: daily.workMinutes };
  }
  return best;
}

/** Strongest 3-hour local window, splitting each session across clock hours. */
export function bestTime(
  sessions: readonly LocalWorkSession[],
  timezone: string,
  rangeStart: number,
  rangeEnd: number,
): BestTime | null {
  const minutesByHour = new Array<number>(24).fill(0);
  let total = 0;
  for (const session of sessions) {
    if (!countsAsCompletedSession(session)) continue;
    const started = Date.parse(session.startedAt);
    const ended = session.endedAt
      ? Date.parse(session.endedAt)
      : started + (session.durationMinutes ?? 0) * 60_000;
    let cursor = Math.max(started, rangeStart);
    const end = Math.min(ended, rangeEnd);
    while (cursor < end) {
      // Slice on local clock hour boundaries so half-hour zones (e.g. Asia/Kolkata +05:30) stay accurate.
      const localMinute = Number(localTimeOf(cursor, timezone).slice(3, 5));
      const msIntoLocalHour = localMinute * 60_000 + (cursor % 60_000);
      const nextLocalHour = cursor + (3_600_000 - msIntoLocalHour);
      const sliceEnd = Math.min(nextLocalHour, end);
      const minutes = (sliceEnd - cursor) / 60_000;
      minutesByHour[localHourOf(cursor, timezone)] += minutes;
      total += minutes;
      cursor = sliceEnd;
    }
  }
  if (Math.round(total) === 0) return null;
  let bestHour = 0;
  let bestMinutes = -1;
  for (let hour = 0; hour + 3 <= 24; hour += 1) {
    const window = minutesByHour[hour] + minutesByHour[hour + 1] + minutesByHour[hour + 2];
    if (window > bestMinutes) {
      bestMinutes = window;
      bestHour = hour;
    }
  }
  const time = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
  return { startTime: time(bestHour), endTime: time(bestHour + 3), workMinutes: Math.round(bestMinutes) };
}
