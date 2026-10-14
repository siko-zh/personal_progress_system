import type { LocalDataContext } from '../bootstrap';
import type { LocalGoal } from '../planning';
import { addDays, daysBetween, localDateOf, startOfLocalDay } from '../time';
import { LocalWorkspaceNotFoundError, type LocalWorkspace } from '../workspace';
import { buildDailyActivity, isActiveDay, type ActivitySources, type DailyActivity } from './activity';
import {
  MOMENTUM_ALGORITHM,
  momentumForDate,
  streakEndingOn,
  trendAverage,
  type DailyMomentum,
} from './momentum';

/** Raw local evidence for a date window plus its per-day aggregation. */
export type LocalEvidence = {
  workspace: LocalWorkspace;
  timezone: string;
  today: string;
  from: string;
  to: string;
  /** First local date with any history (workspace creation or earlier data). */
  historyStart: string;
  sources: ActivitySources;
  goals: LocalGoal[];
  activity: Map<string, DailyActivity>;
};

export async function requireWorkspace(context: LocalDataContext): Promise<LocalWorkspace> {
  const workspace = await context.repositories.workspace.get();
  if (!workspace) throw new LocalWorkspaceNotFoundError();
  return workspace;
}

export async function localToday(context: LocalDataContext): Promise<string> {
  const workspace = await requireWorkspace(context);
  return localDateOf(context.clock(), workspace.timezone);
}

/**
 * Loads sessions, entries and planning entities needed to evaluate activity
 * in [from, to] (local dates). Sessions are selected by local start date.
 */
export async function loadEvidence(
  context: LocalDataContext,
  window: { from: string; to: string },
): Promise<LocalEvidence> {
  const workspace = await requireWorkspace(context);
  const timezone = workspace.timezone;
  const { planning, tracking } = context.repositories;
  const [sessions, entries, tasks, habits, areas, goals] = await Promise.all([
    tracking.listSessionsBetween(
      startOfLocalDay(window.from, timezone),
      startOfLocalDay(addDays(window.to, 1), timezone),
    ),
    tracking.listAllHabitEntries({ from: window.from, to: window.to }),
    planning.listTasks(),
    planning.listHabits(),
    planning.listAreas(),
    planning.listGoals(),
  ]);
  const sources: ActivitySources = { sessions, entries, tasks, habits, areas };
  const activity = buildDailyActivity(sources, timezone, window.from, window.to);
  const workspaceStart = localDateOf(workspace.createdAt, timezone);
  const firstActive = [...activity.entries()]
    .filter(([, daily]) => isActiveDay(daily))
    .map(([date]) => date)
    .sort()[0];
  return {
    workspace,
    timezone,
    today: localDateOf(context.clock(), timezone),
    from: window.from,
    to: window.to,
    historyStart: firstActive && firstActive < workspaceStart ? firstActive : workspaceStart,
    sources,
    goals,
    activity,
  };
}

export function activeGoalIds(goals: readonly LocalGoal[]): Set<string> {
  return new Set(goals.filter((goal) => goal.status === 'ACTIVE').map((goal) => goal.id));
}

export type MomentumSummary = {
  date: string;
  today: DailyMomentum;
  weekChange: number;
  streak: number;
  trend7d: number;
  trend14d: number;
  trend30d: number;
};

/** Daily scores for consecutive dates ending on `to`, never before history start. */
export function scoresUntil(evidence: LocalEvidence, to: string, days: number): number[] {
  const activeGoals = activeGoalIds(evidence.goals);
  const scores: number[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(to, -offset);
    if (date < evidence.historyStart && date !== to) continue;
    scores.push(momentumForDate(evidence.activity, date, activeGoals).score);
  }
  return scores;
}

/** Window that covers streak lookback and the 30-day trend of `today`. */
export function momentumWindow(today: string): { from: string; to: string } {
  return {
    from: addDays(today, -Math.max(MOMENTUM_ALGORITHM.streakLookbackDays, 60)),
    to: today,
  };
}

export function summarizeMomentum(evidence: LocalEvidence): MomentumSummary {
  const today = evidence.today;
  if (daysBetween(evidence.from, today) < 59) {
    throw new Error('Momentum summary needs at least 60 days of evidence.');
  }
  const activeGoals = activeGoalIds(evidence.goals);
  const current = momentumForDate(evidence.activity, today, activeGoals);
  const weekAgo = momentumForDate(evidence.activity, addDays(today, -7), activeGoals);
  const scores = scoresUntil(evidence, today, 30);
  return {
    date: today,
    today: current,
    weekChange: current.score - weekAgo.score,
    streak: streakEndingOn(evidence.activity, today),
    trend7d: trendAverage(scores, 7),
    trend14d: trendAverage(scores, 14),
    trend30d: trendAverage(scores, 30),
  };
}
