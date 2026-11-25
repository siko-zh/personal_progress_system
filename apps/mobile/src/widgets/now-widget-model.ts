import { chooseNow } from '@/features/today/day-plan';
import { habitProgressLabel } from '@/features/today/habit-progress';
import type { DashboardTodayDto, PlanItemDto, TodayHabitDto } from '@/features/today/types';
import { formatMinutes, t } from '@/lib/i18n';
import type { TrackColorKey } from '@/local-data/track-colors';
import { WIDGET_URIS } from './widget-routes';

/** Plain view-model for the "Now / Quick Start" 4×1 widget. */
export type NowWidgetModel = {
  eyebrow: string;
  title: string;
  meta: string | null;
  trackColor: TrackColorKey | null;
  actionLabel: string;
  actionUri: string | null;
  logUri: string;
  isRunning: boolean;
  /** True before onboarding finishes — tapping opens the app instead of deep links. */
  onboarding: boolean;
};

export function nowOnboardingModel(): NowWidgetModel {
  return {
    eyebrow: t('Now'),
    title: t('Open Personal Progress to start.'),
    meta: null,
    trackColor: null,
    actionLabel: t('Start'),
    actionUri: null,
    logUri: WIDGET_URIS.log,
    isRunning: false,
    onboarding: true,
  };
}

function focusUriForPlanItem(
  item: PlanItemDto,
  habitById: ReadonlyMap<string, TodayHabitDto>,
): string {
  if (item.habitId) {
    const habit = habitById.get(item.habitId);
    if (!habit || habit.measurementType !== 'BOOLEAN') {
      return WIDGET_URIS.focusForHabit(item.habitId);
    }
    return WIDGET_URIS.habitDetail(item.habitId);
  }
  return item.synthetic ? WIDGET_URIS.focusNew : WIDGET_URIS.focusForTask(item.taskId);
}

/**
 * Picks Today's one primary action using the same `chooseNow` rules as TodayScreen:
 * running session → active plan block → upcoming plan block → anytime task → open habit.
 */
export function nowWidgetModel(
  dashboard: DashboardTodayDto,
  nowMs: number = Date.parse(dashboard.now),
): NowWidgetModel {
  const missedIds = new Set(dashboard.missedTasks.map((item) => item.task.id));
  const habitById = new Map(dashboard.todayHabits.map((habit) => [habit.id, habit]));
  const scheduledHabitIds = new Set([
    ...dashboard.plan.filter((item) => item.habitId !== null).map((item) => item.habitId!),
    ...dashboard.missedTasks
      .filter((item) => item.planned.date === dashboard.date && item.task.habitId !== null)
      .map((item) => item.task.habitId!),
  ]);

  const anytimeTask =
    dashboard.todayTasks.find((task) => {
      if (task.scheduledStart !== null) return false;
      if (task.status === 'COMPLETED' || task.status === 'SKIPPED') return false;
      if (missedIds.has(task.id)) return false;
      const habit = task.habitId ? habitById.get(task.habitId) : undefined;
      return !habit || habit.entryStatus === null;
    }) ?? null;

  const openHabit =
    dashboard.todayHabits.find(
      (habit) => habit.entryStatus === null && !scheduledHabitIds.has(habit.id),
    ) ?? null;

  const choice = chooseNow({
    hasSession: Boolean(dashboard.activeSession),
    recoveryHabit: null,
    plan: dashboard.plan,
    nowMs,
    anytimeTask,
    openHabit,
  });

  if (choice?.kind === 'session' && dashboard.activeSession) {
    const session = dashboard.activeSession;
    const track = session.goalId ? dashboard.tracks[session.goalId] : undefined;
    return {
      eyebrow: session.pausedAt ? t('Paused') : t('In progress'),
      title: session.title ?? session.habitTitle ?? session.taskTitle ?? t('Focus session'),
      meta: track?.title ?? session.goalTitle ?? null,
      trackColor: track?.color ?? null,
      actionLabel: t('Open timer'),
      actionUri: WIDGET_URIS.session,
      logUri: WIDGET_URIS.log,
      isRunning: true,
      onboarding: false,
    };
  }

  if (choice?.kind === 'now') {
    return {
      eyebrow: t('Now · until {{0}}', choice.item.endLabel),
      title: choice.item.title,
      meta: choice.item.trackTitle,
      trackColor: choice.item.trackColor,
      actionLabel: t('Focus'),
      actionUri: focusUriForPlanItem(choice.item, habitById),
      logUri: WIDGET_URIS.log,
      isRunning: false,
      onboarding: false,
    };
  }

  if (choice?.kind === 'next') {
    return {
      eyebrow: `${t('In {{0}}', formatMinutes(choice.minutes))} · ${choice.item.startLabel}`,
      title: choice.item.title,
      meta: choice.item.trackTitle,
      trackColor: choice.item.trackColor,
      actionLabel: t('Focus'),
      actionUri: focusUriForPlanItem(choice.item, habitById),
      logUri: WIDGET_URIS.log,
      isRunning: false,
      onboarding: false,
    };
  }

  if (choice?.kind === 'anytime') {
    const track = choice.task.goalId ? dashboard.tracks[choice.task.goalId] : undefined;
    return {
      eyebrow: t('Anytime'),
      title: choice.task.title,
      meta: track?.title ?? null,
      trackColor: track?.color ?? null,
      actionLabel: t('Focus'),
      actionUri: WIDGET_URIS.focusForTask(choice.task.id),
      logUri: WIDGET_URIS.log,
      isRunning: false,
      onboarding: false,
    };
  }

  if (choice?.kind === 'habit') {
    const isBoolean = choice.habit.measurementType === 'BOOLEAN';
    return {
      eyebrow: choice.habit.goalTitle ?? t('Habit'),
      title: choice.habit.title,
      meta: habitProgressLabel(choice.habit),
      trackColor: choice.habit.goalColor,
      actionLabel: isBoolean ? t('Start') : t('Focus'),
      actionUri: isBoolean
        ? WIDGET_URIS.habitDetail(choice.habit.id)
        : WIDGET_URIS.focusForHabit(choice.habit.id),
      logUri: WIDGET_URIS.log,
      isRunning: false,
      onboarding: false,
    };
  }

  return {
    eyebrow: t('Today'),
    title:
      dashboard.planTotal > 0 ? t('Nothing else planned for today.') : t('Start focus'),
    meta: `${t('Momentum')} ${dashboard.momentum.score}`,
    trackColor: null,
    actionLabel: t('Focus'),
    actionUri: WIDGET_URIS.focusNew,
    logUri: WIDGET_URIS.log,
    isRunning: false,
    onboarding: false,
  };
}
