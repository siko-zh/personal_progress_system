import type { LocalDataContext } from '@/local-data/bootstrap';
import type { LocalArea, LocalGoal, LocalHabit, LocalTask } from '@/local-data/planning';
import { habitDueOn } from '@/local-data/habit-frequency';
import { missedActions } from '@/local-data/missed-actions';
import { countsAsHabitProgress, habitGoalId } from '@/local-data/progress/activity';
import { newestFirst } from '@/local-data/ordering';
import { loadEvidence, momentumWindow, summarizeMomentum, localToday } from '@/local-data/progress/evidence';
import { momentumBreakdown } from '@/local-data/progress/momentum';
import { localDateOf } from '@/local-data/time';
import type { LocalHabitEntry, LocalWorkSession } from '@/local-data/tracking';
import { buildDayPlan, planProgress } from './day-plan';
import type { ActiveSessionDto, DashboardTodayDto, TodayHabitDto } from './types';

const CAPACITY_NOTE = 'Connect health data for capacity insights';

/** Today's work: open tasks for today or unscheduled, plus tasks completed today. */
export function isTodayTask(task: LocalTask, today: string, timezone: string): boolean {
  if (task.status === 'COMPLETED') {
    return task.completedAt !== null && localDateOf(task.completedAt, timezone) === today;
  }
  if (task.status === 'ARCHIVED' || task.status === 'CANCELLED') return false;
  if (task.status === 'IN_PROGRESS') return true;
  if (task.scheduledStart === null) return true;
  return localDateOf(task.scheduledStart, timezone) === today;
}

/**
 * TIME counts session minutes, COUNT counts sessions (never minutes), BOOLEAN
 * and OPTIONAL_RESULT are 1 when the entry is DONE or MINIMUM.
 */
function todayValue(
  habit: LocalHabit,
  entry: LocalHabitEntry | undefined,
  minutes: number,
  sessions: number,
): number {
  const entryValue = entry?.value ?? null;
  switch (habit.measurementType) {
    case 'BOOLEAN':
    case 'OPTIONAL_RESULT':
      return entry && (entry.status === 'DONE' || entry.status === 'MINIMUM') ? 1 : 0;
    case 'COUNT':
      return entryValue !== null ? Math.max(entryValue, sessions) : sessions;
    default:
      return entryValue !== null ? Math.max(minutes, entryValue) : minutes;
  }
}

function todayHabits(
  habits: readonly LocalHabit[],
  goals: readonly LocalGoal[],
  areas: readonly LocalArea[],
  todaysSessions: readonly LocalWorkSession[],
  todaysEntries: readonly LocalHabitEntry[],
  today: string,
  recentEntries: readonly LocalHabitEntry[],
): TodayHabitDto[] {
  const goalTitles = new Map(goals.map((goal) => [goal.id, goal.title]));
  const goalColors = new Map(goals.map((goal) => [goal.id, goal.color]));
  const areasById = new Map(areas.map((area) => [area.id, area]));
  const areaGoals = new Map(areas.map((area) => [area.id, area.goalId]));
  const minutesByHabit = new Map<string, number>();
  const sessionsByHabit = new Map<string, number>();
  for (const session of todaysSessions) {
    if (session.status !== 'COMPLETED' || !session.habitId) continue;
    sessionsByHabit.set(session.habitId, (sessionsByHabit.get(session.habitId) ?? 0) + 1);
    minutesByHabit.set(
      session.habitId,
      (minutesByHabit.get(session.habitId) ?? 0) + (session.durationMinutes ?? 0),
    );
  }
  const entriesByHabit = new Map(todaysEntries.map((entry) => [entry.habitId, entry]));
  const settledByHabit = new Map<string, Set<string>>();
  for (const entry of recentEntries) {
    if (!countsAsHabitProgress(entry)) continue;
    const dates = settledByHabit.get(entry.habitId) ?? new Set<string>();
    dates.add(entry.localDate);
    settledByHabit.set(entry.habitId, dates);
  }
  // A habit shows on the days its frequency asks for, or whenever today has an entry.
  const due = (habit: LocalHabit) =>
    entriesByHabit.has(habit.id) ||
    habitDueOn(habit, today, settledByHabit.get(habit.id) ?? new Set());

  return newestFirst(habits.filter((habit) => habit.active && due(habit))).map((habit) => {
    const area = habit.areaId ? areasById.get(habit.areaId) : undefined;
    const goalId = habitGoalId(habit, areaGoals);
    const entry = entriesByHabit.get(habit.id);
    return {
      id: habit.id,
      goalId,
      goalTitle: goalId ? (goalTitles.get(goalId) ?? null) : null,
      goalColor: goalId ? (goalColors.get(goalId) ?? null) : null,
      areaId: habit.areaId,
      areaTitle: area?.title ?? null,
      title: habit.title,
      measurementType: habit.measurementType,
      normalTarget: habit.normalTarget,
      minimumTarget: habit.minimumTarget,
      targetUnit: habit.targetUnit,
      todayValue: todayValue(
        habit,
        entry,
        minutesByHabit.get(habit.id) ?? 0,
        sessionsByHabit.get(habit.id) ?? 0,
      ),
      entryStatus: entry?.status ?? null,
      skipReason: entry?.skipReason ?? null,
    };
  });
}

export function toActiveSession(session: LocalWorkSession | null): ActiveSessionDto {
  if (!session) return null;
  return {
    id: session.id,
    taskId: session.taskId,
    taskTitle: session.taskTitle,
    habitId: session.habitId,
    habitTitle: session.habitTitle,
    title: session.title,
    goalId: session.goalId,
    goalTitle: session.goalTitle,
    plannedMinutes: session.plannedMinutes,
    startedAt: session.startedAt,
    focusMode: session.focusMode,
    focusMinutes: session.focusMinutes,
    shortBreakMinutes: session.shortBreakMinutes,
    longBreakMinutes: session.longBreakMinutes,
    cyclesBeforeLongBreak: session.cyclesBeforeLongBreak,
    currentPhase: session.currentPhase,
    phaseStartedAt: session.phaseStartedAt,
    phaseElapsedSeconds: session.phaseElapsedSeconds,
    focusedSeconds: session.focusedSeconds,
    completedFocusCycles: session.completedFocusCycles,
    pausedAt: session.pausedAt,
  };
}

/** Local equivalent of the former `GET /dashboard/today`. */
export async function loadTodayDashboard(context: LocalDataContext): Promise<DashboardTodayDto> {
  const today = await localToday(context);
  const evidence = await loadEvidence(context, momentumWindow(today));
  const momentum = summarizeMomentum(evidence);
  const { sources, goals, timezone } = evidence;
  const { planning, tracking } = context.repositories;
  const [activeSession, rules, commitments] = await Promise.all([
    tracking.getActiveSession(),
    planning.listAvailabilityRules(true),
    planning.listFixedCommitments(),
  ]);
  const todaysSessions = sources.sessions.filter(
    (session) => localDateOf(session.startedAt, timezone) === today,
  );
  const todaysEntries = sources.entries.filter((entry) => entry.localDate === today);

  const missedTasks = missedActions({
    tasks: sources.tasks,
    sessions: sources.sessions,
    entries: sources.entries,
    constraints: { timezone, rules, commitments, tasks: sources.tasks },
    now: context.clock(),
  });
  const tracks = Object.fromEntries(goals.map((goal) => [goal.id, { title: goal.title, color: goal.color }]));
  const todayTasks = newestFirst(sources.tasks.filter((task) => isTodayTask(task, today, timezone)));
  const habitsToday = todayHabits(
    sources.habits,
    goals,
    sources.areas,
    todaysSessions,
    todaysEntries,
    today,
    sources.entries,
  );
  const plan = buildDayPlan({
    tasks: todayTasks,
    entries: todaysEntries,
    tracks,
    // Minutes only for time habits, like the Calendar's habit blocks.
    habitMinimums: new Map(
      sources.habits.map((habit) => [habit.id, habit.measurementType === 'TIME' ? habit.minimumTarget : null]),
    ),
    missedIds: new Set(missedTasks.map((item) => item.task.id)),
    today,
    timezone,
    habits: habitsToday,
    sessions: todaysSessions,
  });

  const progress = planProgress(plan);
  // Missed and skipped blocks leave the plan, so «all of it done» has to look for them (spec §0.8).
  const missedIds = new Set(missedTasks.map((item) => item.task.id));
  const skippedHabits = new Set(todaysEntries.filter((entry) => entry.status === 'SKIPPED').map((entry) => entry.habitId));
  const dropped = sources.tasks.some(
    (task) =>
      task.scheduledStart !== null &&
      localDateOf(task.scheduledStart, timezone) === today &&
      (missedIds.has(task.id) ||
        task.status === 'SKIPPED' ||
        (task.status !== 'COMPLETED' && task.habitId !== null && skippedHabits.has(task.habitId))),
  );

  return {
    date: today,
    now: context.clock(),
    timezone,
    plan,
    ...progress,
    // At least one real block: a lone habit marked on an empty plan is not «the day done».
    planComplete: plan.some((item) => !item.synthetic) && progress.planDone === progress.planTotal && !dropped,
    momentum: {
      score: momentum.today.score,
      weekChange: momentum.weekChange,
      trend7d: momentum.trend7d,
      breakdown: momentumBreakdown(momentum.today),
    },
    todayTasks,
    missedTasks,
    todayHabits: habitsToday,
    activeGoals: goals
      .filter((goal) => goal.status === 'ACTIVE')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((goal) => ({ id: goal.id, title: goal.title, color: goal.color })),
    tracks,
    activeSession: toActiveSession(activeSession),
    capacity: { level: 'UNKNOWN', note: CAPACITY_NOTE },
  };
}
