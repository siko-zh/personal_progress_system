import type { LocalDataContext } from '../bootstrap';
import type { LocalGoalStreakNorm, LocalGoalStreakNormEntry } from '../planning';
import { addDays, daysBetween, isoDayOfWeek, localDateOf, mondayOf } from '../time';
import type { DailyActivity } from './activity';
import { loadEvidence, requireWorkspace } from './evidence';

/** Track streak constants defined by spec v3.3 §5.4.1. */
export const TRACK_STREAK_RULES = Object.freeze({
  minNorm: 1,
  maxNorm: 7,
  maxFreezes: 2,
  weeksPerFreeze: 4,
  recentWeeksCount: 8,
});

export type TrackStreakStatus = 'off' | 'not_started' | 'active' | 'ended';
export type TrackStreakDayState = 'done' | 'rest' | 'today' | 'future';
export type TrackStreakWeekStatus = 'met' | 'frozen' | 'missed' | 'current' | 'off';

export type TrackStreakDay = {
  date: string;
  /** ISO day of week: 1 (Monday) … 7 (Sunday). */
  dayOfWeek: number;
  isToday: boolean;
  done: boolean;
  state: TrackStreakDayState;
};

export type TrackStreakWeekSummary = {
  weekStart: string;
  status: TrackStreakWeekStatus;
  doneDays: number;
  targetDays: number | null;
};

export type TrackStreakCurrentWeek = {
  weekStart: string;
  doneDays: number;
  targetDays: number;
  remainingNeeded: number;
  /** Days left in this calendar week including today (1..7). */
  daysLeft: number;
  doneToday: boolean;
  /** True when the remaining norm can still be reached with remaining unlogged days this week. */
  canSaveWithWork: boolean;
  /** Spec §5.4.1 п. 8 + StreakHint: active streak at risk, today not yet logged, savable or covered by freeze. */
  atRisk: boolean;
  /** True on Sunday when today is the last chance to meet the weekly norm. */
  isLastChance: boolean;
  days: TrackStreakDay[];
};

export type TrackStreak = {
  goalId: string;
  enabled: boolean;
  status: TrackStreakStatus;
  /** Configured norm shown in the picker (1..7 or null). */
  configuredNorm: number | null;
  /** Effective norm for the current calendar week (1..7 or null). */
  effectiveNorm: number | null;
  /** Calendar days in a row (including rest days) from startedOn through today; 0 if inactive. */
  streakDays: number;
  /** All-time longest streak in calendar days for this track (0 when streak is off). */
  recordDays: number;
  /** Local date (YYYY-MM-DD) when the current streak began, or null. */
  startedOn: string | null;
  /** Held freezes (0..2). */
  freezesHeld: number;
  maxFreezes: number;
  /** Consecutive completed met weeks toward the next freeze (0..3). */
  weeksTowardNextFreeze: number;
  /** Completed met weeks still needed for the next freeze (1..4, or 0 when at max). */
  weeksUntilNextFreeze: number;
  /** True when the current week has no unbroken streak entering from the previous week. */
  isFirstWeek: boolean;
  currentWeek: TrackStreakCurrentWeek | null;
  /** Last 8 weeks oldest-left ending with the current week (7 past + 1 current). */
  recentWeeks: TrackStreakWeekSummary[];
};

export type TrackStreakInput = {
  goalId: string;
  /** Local calendar dates (YYYY-MM-DD in workspace timezone) with work on this track. */
  activeDates: ReadonlySet<string>;
  /** Norm history entries for this track (any order; effectiveWeek is Monday YYYY-MM-DD). */
  norms: readonly LocalGoalStreakNorm[];
  /** Current local date (YYYY-MM-DD in workspace timezone). */
  today: string;
};

export type PlanStreakNormChangeInput = {
  existingNorms: readonly LocalGoalStreakNorm[];
  /** Current local date (YYYY-MM-DD in workspace timezone). */
  localDate: string;
  /** Requested weekly norm (1..7) or null for «Без стрика». */
  weeklyNorm: number | null;
  /** Distinct active days already recorded for this track earlier in the current week ([monday, localDate)). */
  doneDaysBeforeToday?: number;
};

export type PlannedStreakNormChange = {
  fromWeek: string;
  entries: LocalGoalStreakNormEntry[];
};

function sortNorms(norms: readonly LocalGoalStreakNorm[], goalId?: string): LocalGoalStreakNorm[] {
  return norms
    .filter((entry) => !goalId || entry.goalId === goalId)
    .slice()
    .sort((left, right) => left.effectiveWeek.localeCompare(right.effectiveWeek));
}

/** Returns the weekly norm effective on Monday `weekStart`, or null if disabled/unset. */
export function normForWeek(
  sortedNorms: readonly LocalGoalStreakNorm[],
  weekStart: string,
): number | null {
  let effective: number | null = null;
  for (const entry of sortedNorms) {
    if (entry.effectiveWeek > weekStart) break;
    effective = entry.weeklyNorm;
  }
  return effective;
}

/**
 * Computes the atomic norm-history update for changing a track's weekly norm
 * on `localDate` (spec §5.4.1 п. 4, 7).
 *
 * - Past weeks (< mondayOf(localDate)) are never touched.
 * - Enabling or raising mid-week caps this week's effective norm to what is
 *   still achievable (`doneDaysBeforeToday + daysLeft`) without ever lowering
 *   below an existing norm, and schedules the full norm for next Monday.
 * - Lowering applies immediately from the current week and clears future rows.
 * - Setting `null` disables from the current week (or clears >= current week
 *   if no prior norm existed).
 */
export function planStreakNormChange(input: PlanStreakNormChangeInput): PlannedStreakNormChange {
  const weekStart = mondayOf(input.localDate);
  const nextWeek = addDays(weekStart, 7);
  const daysLeft = 8 - isoDayOfWeek(input.localDate);
  const doneBefore = Math.max(0, Math.floor(input.doneDaysBeforeToday ?? 0));
  const sorted = sortNorms(input.existingNorms);

  let priorNormBeforeWeek: number | null = null;
  for (const entry of sorted) {
    if (entry.effectiveWeek >= weekStart) break;
    priorNormBeforeWeek = entry.weeklyNorm;
  }
  const currentNormAtWeek = normForWeek(sorted, weekStart);

  if (input.weeklyNorm === null) {
    if (priorNormBeforeWeek === null) {
      return { fromWeek: weekStart, entries: [] };
    }
    return {
      fromWeek: weekStart,
      entries: [{ effectiveWeek: weekStart, weeklyNorm: null }],
    };
  }

  const requested = input.weeklyNorm;
  const maxAchievable = doneBefore + daysLeft;
  let capped: number;
  if (currentNormAtWeek === null) {
    capped = Math.min(requested, maxAchievable);
  } else if (requested > currentNormAtWeek) {
    capped = Math.max(currentNormAtWeek, Math.min(requested, maxAchievable));
  } else {
    capped = requested;
  }

  if (capped < requested) {
    return {
      fromWeek: weekStart,
      entries: [
        { effectiveWeek: weekStart, weeklyNorm: capped },
        { effectiveWeek: nextWeek, weeklyNorm: requested },
      ],
    };
  }

  return {
    fromWeek: weekStart,
    entries: [{ effectiveWeek: weekStart, weeklyNorm: requested }],
  };
}

/** Extracts local dates with activity for `goalId` from daily Momentum activity. */
export function trackActiveDates(
  activity: ReadonlyMap<string, DailyActivity>,
  goalId: string,
): Set<string> {
  const dates = new Set<string>();
  for (const [date, daily] of activity.entries()) {
    if (daily.goals.has(goalId)) dates.add(date);
  }
  return dates;
}

function activeDatesInWeek(
  activeDates: ReadonlySet<string>,
  weekStart: string,
  maxDate: string,
): string[] {
  const found: string[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(weekStart, offset);
    if (date > maxDate) break;
    if (activeDates.has(date)) found.push(date);
  }
  return found;
}

function disabledTrackStreak(goalId: string): TrackStreak {
  return {
    goalId,
    enabled: false,
    status: 'off',
    configuredNorm: null,
    effectiveNorm: null,
    streakDays: 0,
    recordDays: 0,
    startedOn: null,
    freezesHeld: 0,
    maxFreezes: TRACK_STREAK_RULES.maxFreezes,
    weeksTowardNextFreeze: 0,
    weeksUntilNextFreeze: TRACK_STREAK_RULES.weeksPerFreeze,
    isFirstWeek: false,
    currentWeek: null,
    recentWeeks: [],
  };
}

/**
 * Deterministic track streak calculation per spec v3.3 §5.4.1.
 * Recomputed purely from track activity history and weekly norm history.
 */
export function calculateTrackStreak(input: TrackStreakInput): TrackStreak {
  const { goalId, activeDates, today } = input;
  const sortedNorms = sortNorms(input.norms, goalId);
  const currentWeekStart = mondayOf(today);
  const rawCurrentNorm = normForWeek(sortedNorms, currentWeekStart);

  // Spec §5.4.1 п. 1: without a norm, streak is neither computed nor shown.
  if (rawCurrentNorm === null) {
    return disabledTrackStreak(goalId);
  }

  const nextWeekStart = addDays(currentWeekStart, 7);
  const scheduledNextWeek = sortedNorms.find((entry) => entry.effectiveWeek === nextWeekStart);
  const configuredNorm = scheduledNextWeek?.weeklyNorm ?? rawCurrentNorm;

  const firstEnabled = sortedNorms.find(
    (entry) => entry.weeklyNorm !== null && entry.effectiveWeek <= currentWeekStart,
  );
  const firstWeek = firstEnabled ? firstEnabled.effectiveWeek : currentWeekStart;

  let inStreak = false;
  let streakStartDate: string | null = null;
  let freezesHeld = 0;
  let consecutiveMetWeeks = 0;
  let recordDays = 0;
  let hadEndedStreak = false;

  const outcomes = new Map<string, TrackStreakWeekSummary>();

  // Simulate every completed week strictly before the current week.
  for (let weekStart = firstWeek; weekStart < currentWeekStart; weekStart = addDays(weekStart, 7)) {
    const rawNorm = normForWeek(sortedNorms, weekStart);
    const weekEnd = addDays(weekStart, 6);
    const activeInWeek = activeDatesInWeek(activeDates, weekStart, weekEnd);
    const doneDays = activeInWeek.length;

    if (rawNorm === null) {
      inStreak = false;
      streakStartDate = null;
      freezesHeld = 0;
      consecutiveMetWeeks = 0;
      outcomes.set(weekStart, { weekStart, status: 'off', doneDays, targetDays: null });
      continue;
    }

    if (!inStreak) {
      if (doneDays === 0) {
        outcomes.set(weekStart, { weekStart, status: 'off', doneDays: 0, targetDays: rawNorm });
        continue;
      }
      // First week of a new streak: cap norm by days remaining from the first active day (spec §5.4.1 п. 4).
      const firstActive = activeInWeek[0]!;
      const targetDays = Math.min(rawNorm, 8 - isoDayOfWeek(firstActive));
      if (doneDays >= targetDays) {
        inStreak = true;
        streakStartDate = firstActive;
        consecutiveMetWeeks = 1;
        recordDays = Math.max(recordDays, daysBetween(firstActive, weekEnd) + 1);
        outcomes.set(weekStart, { weekStart, status: 'met', doneDays, targetDays });
      } else {
        // First week failed (0 freezes held): streak does not carry into next week.
        hadEndedStreak = true;
        outcomes.set(weekStart, { weekStart, status: 'missed', doneDays, targetDays });
      }
      continue;
    }

    // Continuing an active streak through a completed week.
    const targetDays = rawNorm;
    if (doneDays >= targetDays) {
      if (freezesHeld < TRACK_STREAK_RULES.maxFreezes) {
        consecutiveMetWeeks += 1;
        if (consecutiveMetWeeks >= TRACK_STREAK_RULES.weeksPerFreeze) {
          freezesHeld += 1;
          consecutiveMetWeeks = 0;
        }
      } else {
        consecutiveMetWeeks = 0;
      }
      recordDays = Math.max(recordDays, daysBetween(streakStartDate!, weekEnd) + 1);
      outcomes.set(weekStart, { weekStart, status: 'met', doneDays, targetDays });
    } else if (freezesHeld > 0) {
      // Auto-consume one freeze; streak continues and the 4-week earning counter resets.
      freezesHeld -= 1;
      consecutiveMetWeeks = 0;
      recordDays = Math.max(recordDays, daysBetween(streakStartDate!, weekEnd) + 1);
      outcomes.set(weekStart, { weekStart, status: 'frozen', doneDays, targetDays });
    } else {
      // No freeze left: streak ends; record stays preserved from completed weeks.
      inStreak = false;
      streakStartDate = null;
      consecutiveMetWeeks = 0;
      hadEndedStreak = true;
      outcomes.set(weekStart, { weekStart, status: 'missed', doneDays, targetDays });
    }
  }

  // Evaluate the current (open) week: it can never fail before Sunday night (spec §5.4.1 п. 3).
  const activeThisWeek = activeDatesInWeek(activeDates, currentWeekStart, today);
  const doneDays = activeThisWeek.length;
  const daysLeft = 8 - isoDayOfWeek(today);
  const doneToday = activeDates.has(today);
  const isFirstWeek = !inStreak;

  let targetDays: number;
  let streakDays: number;
  let startedOn: string | null;
  let status: TrackStreakStatus;

  if (inStreak) {
    targetDays = rawCurrentNorm;
    startedOn = streakStartDate!;
    streakDays = daysBetween(startedOn, today) + 1;
    recordDays = Math.max(recordDays, streakDays);
    status = 'active';
  } else if (doneDays > 0) {
    const firstActive = activeThisWeek[0]!;
    targetDays = Math.min(rawCurrentNorm, 8 - isoDayOfWeek(firstActive));
    startedOn = firstActive;
    streakDays = daysBetween(firstActive, today) + 1;
    recordDays = Math.max(recordDays, streakDays);
    status = 'active';
  } else {
    targetDays = Math.min(rawCurrentNorm, daysLeft);
    startedOn = null;
    streakDays = 0;
    status = hadEndedStreak || recordDays > 0 ? 'ended' : 'not_started';
  }

  const remainingNeeded = Math.max(0, targetDays - doneDays);
  const remainingUnloggedDays = doneToday ? daysLeft - 1 : daysLeft;
  const canSaveWithWork = remainingNeeded <= remainingUnloggedDays;
  const atRisk =
    status === 'active' &&
    remainingNeeded > 0 &&
    !doneToday &&
    daysLeft - remainingNeeded <= 1 &&
    (canSaveWithWork || freezesHeld > 0);
  const isLastChance = daysLeft === 1 && remainingNeeded > 0;

  const days: TrackStreakDay[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(currentWeekStart, offset);
    const isToday = date === today;
    const done = date <= today && activeDates.has(date);
    const state: TrackStreakDayState = done
      ? 'done'
      : isToday
        ? 'today'
        : date < today
          ? 'rest'
          : 'future';
    days.push({ date, dayOfWeek: offset + 1, isToday, done, state });
  }

  outcomes.set(currentWeekStart, {
    weekStart: currentWeekStart,
    status: 'current',
    doneDays,
    targetDays,
  });

  // Build the 8-week strip oldest-left ending on the current week.
  const recentWeeks: TrackStreakWeekSummary[] = [];
  const totalRecent = TRACK_STREAK_RULES.recentWeeksCount;
  for (let offset = totalRecent - 1; offset >= 0; offset -= 1) {
    const weekStart = addDays(currentWeekStart, -7 * offset);
    const existing = outcomes.get(weekStart);
    if (existing) {
      recentWeeks.push(existing);
    } else {
      recentWeeks.push({ weekStart, status: 'off', doneDays: 0, targetDays: null });
    }
  }

  const weeksTowardNextFreeze = freezesHeld >= TRACK_STREAK_RULES.maxFreezes ? 0 : consecutiveMetWeeks;
  const weeksUntilNextFreeze =
    freezesHeld >= TRACK_STREAK_RULES.maxFreezes
      ? 0
      : TRACK_STREAK_RULES.weeksPerFreeze - consecutiveMetWeeks;

  return {
    goalId,
    enabled: true,
    status,
    configuredNorm,
    effectiveNorm: targetDays,
    streakDays,
    recordDays,
    startedOn,
    freezesHeld,
    maxFreezes: TRACK_STREAK_RULES.maxFreezes,
    weeksTowardNextFreeze,
    weeksUntilNextFreeze,
    isFirstWeek,
    currentWeek: {
      weekStart: currentWeekStart,
      doneDays,
      targetDays,
      remainingNeeded,
      daysLeft,
      doneToday,
      canSaveWithWork,
      atRisk,
      isLastChance,
      days,
    },
    recentWeeks,
  };
}

/** Convenience wrapper that computes a track streak directly from Momentum DailyActivity. */
export function calculateTrackStreakFromActivity(
  goalId: string,
  activity: ReadonlyMap<string, DailyActivity>,
  norms: readonly LocalGoalStreakNorm[],
  today: string,
): TrackStreak {
  return calculateTrackStreak({
    goalId,
    activeDates: trackActiveDates(activity, goalId),
    norms,
    today,
  });
}

/** Loads full-history track streaks for all tracks (or one track) in the workspace timezone. */
export async function loadTrackStreaks(
  context: LocalDataContext,
  goalId?: string,
): Promise<Map<string, TrackStreak>> {
  const workspace = await requireWorkspace(context);
  const today = localDateOf(context.clock(), workspace.timezone);
  const [goals, allNorms] = await Promise.all([
    goalId
      ? context.repositories.planning.getGoal(goalId).then((goal) => (goal ? [goal] : []))
      : context.repositories.planning.listGoals(),
    context.repositories.planning.listGoalStreakNorms(goalId),
  ]);

  const currentWeekStart = mondayOf(today);
  const normsByGoal = new Map<string, LocalGoalStreakNorm[]>();
  for (const norm of allNorms) {
    const list = normsByGoal.get(norm.goalId) ?? [];
    list.push(norm);
    normsByGoal.set(norm.goalId, list);
  }

  let earliestEnabledWeek: string | null = null;
  for (const goal of goals) {
    const goalNorms = sortNorms(normsByGoal.get(goal.id) ?? []);
    if (normForWeek(goalNorms, currentWeekStart) === null) continue;
    for (const norm of goalNorms) {
      if (
        norm.weeklyNorm !== null &&
        norm.effectiveWeek <= currentWeekStart &&
        (earliestEnabledWeek === null || norm.effectiveWeek < earliestEnabledWeek)
      ) {
        earliestEnabledWeek = norm.effectiveWeek;
      }
    }
  }

  const streaks = new Map<string, TrackStreak>();
  if (earliestEnabledWeek === null) {
    for (const goal of goals) streaks.set(goal.id, disabledTrackStreak(goal.id));
    return streaks;
  }

  const evidence = await loadEvidence(context, { from: earliestEnabledWeek, to: today });
  for (const goal of goals) {
    const goalNorms = normsByGoal.get(goal.id) ?? [];
    streaks.set(
      goal.id,
      calculateTrackStreakFromActivity(goal.id, evidence.activity, goalNorms, evidence.today),
    );
  }
  return streaks;
}

export type AtRiskTrackStreak = {
  goalId: string;
  title: string;
  streak: TrackStreak;
  currentWeek: TrackStreakCurrentWeek;
};

/**
 * Picks active tracks whose weekly norm is currently at risk (spec §5.4.1 п. 8),
 * ordered most urgent first (least slack, fewest freezes, longest streak).
 */
export function selectAtRiskTrackStreaks(
  tracks: readonly { id: string; title: string; status?: string }[],
  streaks: Record<string, TrackStreak> | ReadonlyMap<string, TrackStreak> | undefined,
): AtRiskTrackStreak[] {
  if (!streaks) return [];
  const lookup = (id: string) =>
    streaks instanceof Map ? streaks.get(id) : (streaks as Record<string, TrackStreak>)[id];
  const atRisk: AtRiskTrackStreak[] = [];
  for (const track of tracks) {
    if (track.status && track.status !== 'ACTIVE') continue;
    const streak = lookup(track.id);
    if (!streak?.enabled || !streak.currentWeek?.atRisk) continue;
    atRisk.push({ goalId: track.id, title: track.title, streak, currentWeek: streak.currentWeek });
  }
  return atRisk.sort((left, right) => {
    const leftSlack = left.currentWeek.daysLeft - left.currentWeek.remainingNeeded;
    const rightSlack = right.currentWeek.daysLeft - right.currentWeek.remainingNeeded;
    return (
      leftSlack - rightSlack ||
      left.streak.freezesHeld - right.streak.freezesHeld ||
      right.streak.streakDays - left.streak.streakDays ||
      left.title.localeCompare(right.title)
    );
  });
}

/**
 * Updates a track's weekly norm for the current local week in the workspace
 * timezone, applying the spec §5.4.1 п. 4/7 mid-week cap atomically.
 */
export async function updateTrackStreakNorm(
  context: LocalDataContext,
  goalId: string,
  weeklyNorm: number | null,
): Promise<LocalGoalStreakNorm[]> {
  const workspace = await requireWorkspace(context);
  const today = localDateOf(context.clock(), workspace.timezone);
  const weekStart = mondayOf(today);
  const existingNorms = await context.repositories.planning.listGoalStreakNorms(goalId);

  let doneDaysBeforeToday = 0;
  if (weeklyNorm !== null && today > weekStart) {
    const evidence = await loadEvidence(context, { from: weekStart, to: addDays(today, -1) });
    doneDaysBeforeToday = trackActiveDates(evidence.activity, goalId).size;
  }

  const planned = planStreakNormChange({
    existingNorms,
    localDate: today,
    weeklyNorm,
    doneDaysBeforeToday,
  });
  return context.repositories.planning.replaceGoalStreakNormsFrom(
    goalId,
    planned.fromWeek,
    planned.entries,
  );
}
