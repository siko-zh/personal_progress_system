import { momentumBand, type MomentumBand } from '@/features/progress/use-momentum';
import type { DashboardTodayDto } from '@/features/today/types';
import { t } from '@/lib/i18n';
import type { TrackStreak } from '@/local-data/progress/track-streak';
import type { TrackColorKey } from '@/local-data/track-colors';

export type MomentumWidgetTrack = {
  goalId: string;
  title: string;
  color: TrackColorKey;
  streakDays: number;
  freezesHeld: number;
  /** Compact weekly norm progress, e.g. "2/3". */
  weekProgress: string | null;
  active: boolean;
};

/** Plain view-model for the "Momentum & Streaks" 2×2 widget. */
export type MomentumWidgetModel = {
  title: string;
  score: number;
  band: MomentumBand;
  dormant: boolean;
  stateLabel: string;
  weekChangeLabel: string | null;
  weekChangePositive: boolean;
  activeDaysLabel: string;
  tracks: MomentumWidgetTrack[];
  /** Shown in place of score/tracks before onboarding finishes. */
  onboardingPrompt: string | null;
};

export const MOMENTUM_WIDGET_TRACKS = 2;

function paceState(score: number): string {
  const band = momentumBand(score);
  if (band === 'high') return t('Strong pace');
  if (band === 'medium') return t('Steady pace');
  return t('Building pace');
}

function weekChangeText(change: number): string | null {
  const rounded = Math.round(change);
  if (rounded === 0) return null;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

export function momentumOnboardingModel(): MomentumWidgetModel {
  return {
    title: t('Momentum'),
    score: 0,
    band: 'low',
    dormant: true,
    stateLabel: t('Ready to move'),
    weekChangeLabel: null,
    weekChangePositive: false,
    activeDaysLabel: '',
    tracks: [],
    onboardingPrompt: t('Open Personal Progress to start.'),
  };
}

/**
 * Summarizes Momentum (score, band, 10-segment fill, delta) and up to 2 active
 * tracks with streaks enabled, ordered by longest live streak first.
 */
export function momentumWidgetModel(
  dashboard: DashboardTodayDto,
  streaks?: Record<string, TrackStreak> | ReadonlyMap<string, TrackStreak>,
  maxTracks: number = MOMENTUM_WIDGET_TRACKS,
): MomentumWidgetModel {
  const score = Math.min(100, Math.max(0, Math.round(dashboard.momentum.score)));
  const band = momentumBand(score);
  const dormant = score === 0;
  const lookup = (id: string) =>
    !streaks
      ? undefined
      : streaks instanceof Map
        ? streaks.get(id)
        : (streaks as Record<string, TrackStreak>)[id];

  const tracks: MomentumWidgetTrack[] = dashboard.activeGoals
    .flatMap((goal) => {
      const streak = lookup(goal.id);
      if (!streak?.enabled) return [];
      const week = streak.currentWeek;
      return [
        {
          goalId: goal.id,
          title: goal.title,
          color: goal.color,
          streakDays: streak.streakDays,
          freezesHeld: streak.freezesHeld,
          weekProgress: week ? `${week.doneDays}/${week.targetDays}` : null,
          active: streak.status === 'active' && streak.streakDays > 0,
        },
      ];
    })
    .sort(
      (left, right) =>
        Number(right.active) - Number(left.active) ||
        right.streakDays - left.streakDays ||
        left.title.localeCompare(right.title),
    )
    .slice(0, maxTracks);

  const activeDays = Math.min(7, Math.max(0, Math.round(dashboard.momentum.breakdown.activeDaysLast7)));

  return {
    title: t('Momentum'),
    score,
    band,
    dormant,
    stateLabel: dormant ? t('Ready to move') : paceState(score),
    weekChangeLabel: weekChangeText(dashboard.momentum.weekChange),
    weekChangePositive: dashboard.momentum.weekChange > 0,
    activeDaysLabel: t('{{0}} of 7 active days', activeDays),
    tracks,
    onboardingPrompt: null,
  };
}
