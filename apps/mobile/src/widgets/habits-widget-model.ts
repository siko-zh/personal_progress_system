import { habitProgressLabel } from '@/features/today/habit-progress';
import type { DashboardTodayDto, TodayHabitDto } from '@/features/today/types';
import { t } from '@/lib/i18n';
import type { TrackColorKey } from '@/local-data/track-colors';
import { WIDGET_URIS } from './widget-routes';

export type HabitTileStatus = 'open' | 'done' | 'minimum' | 'skipped';

export type HabitsWidgetItem = {
  id: string;
  title: string;
  trackTitle: string | null;
  trackColor: TrackColorKey | null;
  status: HabitTileStatus;
  detail: string;
  /** True for BOOLEAN / OPTIONAL_RESULT habits that support 1-tap home-screen toggle. */
  toggleable: boolean;
  /** Used when `!toggleable` (TIME / COUNT habits open Focus preselected with the habit). */
  openUri: string;
  localDate: string;
};

/** Plain view-model for the interactive "Habits Today" 4×2 widget. */
export type HabitsWidgetModel = {
  title: string;
  progressLabel: string;
  items: HabitsWidgetItem[];
  more: number;
  empty: string | null;
  onboardingPrompt: string | null;
};

export const HABITS_WIDGET_LIMIT = 4;

export function habitsOnboardingModel(): HabitsWidgetModel {
  return {
    title: t('Habits'),
    progressLabel: '',
    items: [],
    more: 0,
    empty: null,
    onboardingPrompt: t('Open Personal Progress to start.'),
  };
}

function statusOf(habit: TodayHabitDto): HabitTileStatus {
  if (habit.entryStatus === 'DONE') return 'done';
  if (habit.entryStatus === 'MINIMUM') return 'minimum';
  if (habit.entryStatus === 'SKIPPED') return 'skipped';
  return 'open';
}

function statusRank(status: HabitTileStatus): number {
  if (status === 'open') return 0;
  if (status === 'done' || status === 'minimum') return 1;
  return 2;
}

/**
 * Up to 4 habits due today in a 2×2 tile grid: open habits first so unlogged
 * check-ins stay immediately reachable, then settled and skipped ones.
 */
export function habitsWidgetModel(
  dashboard: DashboardTodayDto,
  limit: number = HABITS_WIDGET_LIMIT,
): HabitsWidgetModel {
  const mapped: HabitsWidgetItem[] = dashboard.todayHabits.map((habit) => {
    const status = statusOf(habit);
    const toggleable =
      habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT';
    return {
      id: habit.id,
      title: habit.title,
      trackTitle: habit.goalTitle,
      trackColor: habit.goalColor,
      status,
      detail: habitProgressLabel(habit),
      toggleable,
      openUri: WIDGET_URIS.focusForHabit(habit.id),
      localDate: dashboard.date,
    };
  });

  const ordered = mapped
    .map((item, index) => ({ item, index }))
    .sort((a, b) => statusRank(a.item.status) - statusRank(b.item.status) || a.index - b.index)
    .map(({ item }) => item);

  const done = mapped.filter((item) => item.status === 'done' || item.status === 'minimum').length;
  const total = mapped.length;

  return {
    title: t('Habits'),
    progressLabel: total > 0 ? t('{{0}} of {{1}}', done, total) : '',
    items: ordered.slice(0, limit),
    more: Math.max(0, ordered.length - limit),
    empty: total === 0 ? t('No active habits') : null,
    onboardingPrompt: null,
  };
}
