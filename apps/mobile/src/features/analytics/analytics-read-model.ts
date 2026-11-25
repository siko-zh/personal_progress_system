import type { LocalDataContext } from '@/local-data/bootstrap';
import type { LocalTask } from '@/local-data/planning';
import {
  countsAsCompletedSession,
  countsAsHabitProgress,
  isActiveDay,
  sessionGoalId,
} from '@/local-data/progress/activity';
import { allocateTime, type TimeAllocation } from '@/local-data/progress/allocation';
import {
  ANALYTICS_RULES,
  bestDay,
  bestTime,
  detectPatterns,
  personalBaseline,
} from '@/local-data/progress/analytics';
import { loadEvidence, localToday, type LocalEvidence } from '@/local-data/progress/evidence';
import { isScheduledTaskDone, isScheduledTaskSkipped } from '@/local-data/missed-actions';
import { validSkipReasons } from '@/local-data/tracking-state';
import {
  addDays,
  daysBetween,
  isoWeek,
  localDateOf,
  mondayOf,
  startOfLocalDay,
} from '@/local-data/time';
import type { LocalSkipReason } from '@/local-data/tracking';
import type { TrackColorKey } from '@/local-data/track-colors';
import type {
  PatternDto,
  SkipReasonDto,
  WeeklyDayTrackBarDto,
  WeeklyReportDto,
  WeeklyRhythmDto,
  WeeklyTrackDto,
} from './types';

type Totals = WeeklyReportDto['totals'];

const SKIP_REASON_LABELS: Record<LocalSkipReason, string> = {
  NO_TIME: 'No time',
  TIRED: 'Tired',
  TOO_HARD: 'Too hard',
  DID_NOT_KNOW_WHAT_TO_DO: "Didn't know what to do",
  FORGOT: 'Forgot',
  LOW_MOTIVATION: 'Low motivation',
  OTHER: 'Other',
};

function dateInRange(instant: string | null, timezone: string, from: string, to: string): boolean {
  if (!instant) return false;
  const date = localDateOf(instant, timezone);
  return date >= from && date <= to;
}

function totals(evidence: LocalEvidence, from: string, to: string): Totals {
  const { sources, timezone } = evidence;
  const sessions = sources.sessions.filter(
    (session) =>
      countsAsCompletedSession(session) && dateInRange(session.startedAt, timezone, from, to),
  );
  return {
    workMinutes: sessions.reduce((sum, session) => sum + (session.durationMinutes ?? 0), 0),
    sessions: sessions.length,
    tasksCompleted: sources.tasks.filter(
      (task) => task.status === 'COMPLETED' && dateInRange(task.completedAt, timezone, from, to),
    ).length,
    habitsLogged: sources.entries.filter(
      (entry) => countsAsHabitProgress(entry) && entry.localDate >= from && entry.localDate <= to,
    ).length,
    results: sessions.filter((session) => Boolean(session.resultNote?.trim())).length,
  };
}

function scheduledEnd(task: LocalTask): number {
  if (task.scheduledEnd) return Date.parse(task.scheduledEnd);
  return Date.parse(task.scheduledStart!) + (task.estimatedMinutes ?? 60) * 60_000;
}

/** Active days count only the days of the week that already began: Friday shows "5 of 5", not "5 of 7". */
function weeklyRhythm(evidence: LocalEvidence, from: string, to: string, now: number, today: string): WeeklyRhythmDto {
  let activeDays = 0;
  let periodDays = 0;
  const activeDayFlags: boolean[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const active = date <= today && isActiveDay(evidence.activity.get(date));
    activeDayFlags.push(active);
    if (date <= today) {
      periodDays += 1;
      if (active) activeDays += 1;
    }
  }
  const scheduled = evidence.sources.tasks.filter(
    (task) =>
      task.status !== 'CANCELLED' &&
      task.status !== 'ARCHIVED' &&
      dateInRange(task.scheduledStart, evidence.timezone, from, to),
  );
  const open = (task: LocalTask) => task.status === 'TODO' || task.status === 'IN_PROGRESS';
  let completedBlocks = 0;
  let missedBlocks = 0;
  for (const task of scheduled) {
    const scheduledDate = localDateOf(task.scheduledStart!, evidence.timezone);
    if (isScheduledTaskDone(task, scheduledDate, evidence.sources, evidence.timezone)) {
      completedBlocks += 1;
    } else if (
      isScheduledTaskSkipped(task, scheduledDate, evidence.sources) ||
      (open(task) && scheduledEnd(task) < now)
    ) {
      missedBlocks += 1;
    }
  }
  return {
    activeDays,
    periodDays,
    activeDayFlags,
    scheduledBlocks: scheduled.length,
    completedBlocks,
    missedBlocks,
  };
}

/** Mon–Sun daily focus minutes broken down by track color (most-worked track at the bottom). */
function dailyTrackMinutes(
  evidence: LocalEvidence,
  from: string,
  to: string,
): WeeklyDayTrackBarDto[] {
  const { sources, goals, timezone } = evidence;
  const tasksById = new Map(sources.tasks.map((task) => [task.id, task]));
  const habitsById = new Map(sources.habits.map((habit) => [habit.id, habit]));
  const areaGoals = new Map(sources.areas.map((area) => [area.id, area.goalId]));
  const goalColor = new Map<string, TrackColorKey>(goals.map((goal) => [goal.id, goal.color]));
  const days = new Map<string, Map<string, { color: TrackColorKey | null; minutes: number }>>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    days.set(date, new Map());
  }
  for (const session of sources.sessions) {
    if (!countsAsCompletedSession(session)) continue;
    const date = localDateOf(session.startedAt, timezone);
    const bucket = days.get(date);
    if (!bucket) continue;
    const minutes = session.durationMinutes ?? 0;
    if (minutes <= 0) continue;
    const goalId = sessionGoalId(session, tasksById, habitsById, areaGoals);
    const color = goalId ? (goalColor.get(goalId) ?? null) : null;
    const key = goalId ?? '_none';
    const existing = bucket.get(key);
    bucket.set(key, { color, minutes: (existing?.minutes ?? 0) + minutes });
  }
  return [...days.entries()].map(([date, bucket]) => {
    const segments = [...bucket.values()].sort((left, right) => left.minutes - right.minutes);
    return {
      date,
      totalMinutes: segments.reduce((sum, segment) => sum + segment.minutes, 0),
      segments,
    };
  });
}

function realResults(evidence: LocalEvidence, from: string, to: string): string[] {
  const results = new Set<string>();
  for (const session of evidence.sources.sessions) {
    if (results.size >= ANALYTICS_RULES.maxResults) break;
    if (session.status !== 'COMPLETED' || !session.resultNote?.trim()) continue;
    if (!dateInRange(session.startedAt, evidence.timezone, from, to)) continue;
    results.add(session.resultNote.trim());
  }
  return [...results];
}

/**
 * Every active track's week from the allocation, with the last day it was
 * worked on (a session or completed task in the track, as Momentum counts it).
 */
function weeklyTracks(
  evidence: LocalEvidence,
  allocation: readonly TimeAllocation[],
  today: string,
): WeeklyTrackDto[] {
  const lastWork = new Map<string, string>();
  for (const [date, daily] of evidence.activity) {
    if (date > today) continue;
    for (const goalId of daily.goals) {
      const known = lastWork.get(goalId);
      if (!known || date > known) lastWork.set(goalId, date);
    }
  }
  return evidence.goals
    .map((goal) => {
      const buckets = allocation.filter((item) => item.goalId === goal.id);
      const sum = (key: 'workMinutes' | 'sessions' | 'tasksCompleted' | 'results') =>
        buckets.reduce((total, item) => total + item[key], 0);
      return {
        goal,
        dto: {
          goalId: goal.id,
          title: goal.title,
          color: goal.color,
          workMinutes: sum('workMinutes'),
          sessions: sum('sessions'),
          tasksCompleted: sum('tasksCompleted'),
          results: sum('results'),
          lastWorkDate: lastWork.get(goal.id) ?? null,
          createdOn: localDateOf(goal.createdAt, evidence.timezone),
        },
      };
    })
    .filter(
      ({ goal, dto }) =>
        goal.status === 'ACTIVE' ||
        dto.workMinutes > 0 ||
        dto.sessions > 0 ||
        dto.tasksCompleted > 0,
    )
    .map(({ dto }) => dto)
    .sort(
      (left, right) =>
        right.workMinutes - left.workMinutes ||
        (right.lastWorkDate ?? '').localeCompare(left.lastWorkDate ?? '') ||
        left.title.localeCompare(right.title),
    );
}

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Deterministic, English system copy; the screen localizes it via systemMessage. */
function recommendations(
  current: Totals,
  changePercent: number | null,
  strongestDay: WeeklyReportDto['bestDay'],
): string[] {
  if (current.sessions === 0) {
    return ['No sessions logged — start with a 20-minute minimum day.'];
  }
  const tips: string[] = [];
  if (changePercent !== null && changePercent < -20) {
    tips.push(
      `Down ${Math.round(-changePercent)}% vs last week — a short minimum day can rebuild rhythm.`,
    );
  }
  if (strongestDay) {
    const weekday = new Date(`${strongestDay.date}T00:00:00.000Z`).getUTCDay();
    tips.push(
      `Schedule demanding work on ${WEEKDAY_NAMES[(weekday + 6) % 7]}: historically your best day.`,
    );
  }
  return tips.slice(0, ANALYTICS_RULES.maxRecommendations);
}

/** Local equivalent of the former `GET /analytics/weekly` (Monday-based week). */
export async function loadWeeklyReport(
  context: LocalDataContext,
  weekOffset = 0,
): Promise<WeeklyReportDto> {
  const today = await localToday(context);
  const weekStart = addDays(mondayOf(today), weekOffset * 7);
  const weekEnd = addDays(weekStart, 6);
  const previousStart = addDays(weekStart, -7);
  const patternStart = addDays(today, -(ANALYTICS_RULES.patternPeriodDays - 1));
  const baselineStart = addDays(today, -(ANALYTICS_RULES.baselinePeriodDays - 1));
  const windowStart = [previousStart, patternStart, baselineStart].sort()[0];
  const windowEnd = weekEnd > today ? weekEnd : today;
  const evidence = await loadEvidence(context, { from: windowStart, to: windowEnd });
  const { timezone } = evidence;

  const current = totals(evidence, weekStart, weekEnd);
  const previous = totals(evidence, previousStart, addDays(weekStart, -1));
  const workChangePercent =
    previous.workMinutes > 0
      ? ((current.workMinutes - previous.workMinutes) * 100) / previous.workMinutes
      : null;
  const strongestDay = bestDay(evidence.activity, weekStart, weekEnd);
  const strongestTime = bestTime(
    evidence.sources.sessions,
    timezone,
    Date.parse(startOfLocalDay(weekStart, timezone)),
    Date.parse(startOfLocalDay(addDays(weekEnd, 1), timezone)),
  );
  const patternSessions = evidence.sources.sessions.filter((session) =>
    dateInRange(session.startedAt, timezone, patternStart, today),
  );
  const { week, year } = isoWeek(weekStart);
  const allocation = allocateTime(evidence.sources, evidence.goals, timezone, weekStart, weekEnd);
  const untracked = allocation.filter((item) => item.goalId === null);

  return {
    weekNumber: week,
    year,
    from: weekStart,
    to: weekEnd,
    totals: current,
    previousTotals: previous,
    workChangePercent,
    dailyTrackMinutes: dailyTrackMinutes(evidence, weekStart, weekEnd),
    byArea: allocation,
    byTrack: weeklyTracks(evidence, allocation, today),
    untracked: {
      workMinutes: untracked.reduce((total, item) => total + item.workMinutes, 0),
      sessions: untracked.reduce((total, item) => total + item.sessions, 0),
    },
    today,
    trackHistoryDays: daysBetween(windowStart, today) + 1,
    bestDay: strongestDay,
    bestTime: strongestTime,
    rhythm: weeklyRhythm(evidence, weekStart, weekEnd, Date.parse(context.clock()), today),
    realResults: realResults(evidence, weekStart, weekEnd),
    patterns: detectPatterns(
      patternSessions,
      evidence.sources.tasks,
      timezone,
      evidence.sources.habits,
      evidence.sources.areas,
    ).filter(
      (pattern) => pattern.observations >= ANALYTICS_RULES.weeklyPatternObservations,
    ),
    baseline: personalBaseline(evidence.activity, today),
    recommendations: recommendations(current, workChangePercent, strongestDay),
  };
}

/** Local equivalent of the former `GET /analytics/patterns`. */
export async function loadPatterns(context: LocalDataContext): Promise<PatternDto[]> {
  const today = await localToday(context);
  const from = addDays(today, -(ANALYTICS_RULES.patternPeriodDays - 1));
  const evidence = await loadEvidence(context, { from, to: today });
  return detectPatterns(
    evidence.sources.sessions,
    evidence.sources.tasks,
    evidence.timezone,
    evidence.sources.habits,
    evidence.sources.areas,
  );
}

/** Skip reasons of tasks and habit entries in the last 90 days, most frequent first. */
export async function loadSkipReasonStats(context: LocalDataContext): Promise<SkipReasonDto[]> {
  const today = await localToday(context);
  const from = addDays(today, -(ANALYTICS_RULES.skipReasonPeriodDays - 1));
  const evidence = await loadEvidence(context, { from, to: today });
  const counts = new Map<LocalSkipReason, number>();
  const known = new Set<string>(validSkipReasons());
  const count = (reason: string | null) => {
    if (!reason || !known.has(reason)) return;
    counts.set(reason as LocalSkipReason, (counts.get(reason as LocalSkipReason) ?? 0) + 1);
  };
  for (const task of evidence.sources.tasks) {
    if (dateInRange(task.updatedAt, evidence.timezone, from, today)) count(task.skipReason);
  }
  for (const entry of evidence.sources.entries) count(entry.skipReason);
  return [...counts]
    .map(([reason, total]) => ({ reason, label: SKIP_REASON_LABELS[reason], count: total }))
    .sort((left, right) => right.count - left.count || left.reason.localeCompare(right.reason));
}
