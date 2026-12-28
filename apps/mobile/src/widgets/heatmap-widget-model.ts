import type { HeatmapDto } from '@/features/progress/use-history';
import { countOf, formatMinutes, t } from '@/lib/i18n';
import { addDays, mondayOf } from '@/local-data/time';
import type { HeatmapLevel } from './widget-svg';

export const HEATMAP_WIDGET_WEEKS = 18;

/** Plain view-model for the "Activity Heatmap" 4×2 widget. */
export type HeatmapWidgetModel = {
  title: string;
  summaryLabel: string;
  columns: number;
  /** Column-major cells (`columns × 7`, Monday=row 0 … Sunday=row 6). */
  cells: HeatmapLevel[];
  activeDays: number;
  totalMinutes: number;
  onboardingPrompt: string | null;
};

/** Inclusive Mon–Sun start date for the `weeks`-column widget grid ending on `today`. */
export function heatmapWidgetStartDate(
  today: string,
  weeks: number = HEATMAP_WIDGET_WEEKS,
): string {
  return addDays(mondayOf(today), -(weeks - 1) * 7);
}

export function heatmapOnboardingModel(): HeatmapWidgetModel {
  return {
    title: t('Contribution history'),
    summaryLabel: '',
    columns: HEATMAP_WIDGET_WEEKS,
    cells: [],
    activeDays: 0,
    totalMinutes: 0,
    onboardingPrompt: t('Open Personal Progress to start.'),
  };
}

function levelOf(value: number): Exclude<HeatmapLevel, null> {
  if (value <= 0) return 0;
  if (value < 40) return 1;
  if (value < 70) return 2;
  return 3;
}

/**
 * Aligns the last `weeks` (18) Mon–Sun weeks into a `weeks`×7 Momentum contribution grid
 * matching `ContributionGraph` thresholds, plus active days and total focus time.
 */
export function heatmapWidgetModel(
  heatmap: HeatmapDto,
  today: string = heatmap.to,
  weeks: number = HEATMAP_WIDGET_WEEKS,
): HeatmapWidgetModel {
  const start = heatmapWidgetStartDate(today, weeks);
  const byDate = new Map(heatmap.days.map((day) => [day.date, day]));
  const cells: HeatmapLevel[] = [];
  let activeDays = 0;
  let totalMinutes = 0;

  for (let col = 0; col < weeks; col += 1) {
    for (let row = 0; row < 7; row += 1) {
      const date = addDays(start, col * 7 + row);
      if (date > today) {
        cells.push(null);
        continue;
      }
      const day = byDate.get(date);
      if (day) {
        if (day.workMinutes > 0 || day.completedTasks > 0 || day.completedHabits > 0) {
          activeDays += 1;
        }
        totalMinutes += day.workMinutes;
      }
      cells.push(levelOf(day?.value ?? 0));
    }
  }

  let summaryLabel: string;
  if (activeDays === 0) {
    summaryLabel = t('Your history will grow here');
  } else if (totalMinutes > 0) {
    summaryLabel = `${countOf(activeDays, 'activeDay')} · ${formatMinutes(totalMinutes)}`;
  } else {
    summaryLabel = countOf(activeDays, 'activeDay');
  }

  return {
    title: t('Contribution history'),
    summaryLabel,
    columns: weeks,
    cells,
    activeDays,
    totalMinutes,
    onboardingPrompt: null,
  };
}
