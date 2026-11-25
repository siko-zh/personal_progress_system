/** Registered Android widget names (must match `apps/mobile/app.json`). */
export const TODAY_WIDGET = 'Today';
export const MOMENTUM_WIDGET = 'MomentumStreaks';
export const NOW_WIDGET = 'NowQuickStart';
export const HABITS_WIDGET = 'HabitsToday';
export const HEATMAP_WIDGET = 'ActivityHeatmap';

export const ALL_WIDGET_NAMES = [
  TODAY_WIDGET,
  MOMENTUM_WIDGET,
  NOW_WIDGET,
  HABITS_WIDGET,
  HEATMAP_WIDGET,
] as const;

export type WidgetName = (typeof ALL_WIDGET_NAMES)[number];

/** Custom `clickAction` handled in the background by `widgetTaskHandler`. */
export const TOGGLE_HABIT_ACTION = 'TOGGLE_HABIT';

/** Deep-link URIs matching Expo Router (`scheme: "pps"` in `app.json`). */
export const WIDGET_URIS = {
  session: 'pps://session',
  log: 'pps://log',
  progress: 'pps://progress',
  focusNew: 'pps://focus/new',
  focusForTask: (taskId: string) => `pps://focus/new?taskId=${encodeURIComponent(taskId)}`,
  focusForHabit: (habitId: string) => `pps://focus/new?habitId=${encodeURIComponent(habitId)}`,
  habitDetail: (habitId: string) => `pps://habits/${encodeURIComponent(habitId)}`,
} as const;
