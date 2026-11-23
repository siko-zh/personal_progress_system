import type { TrackColorKey } from '@/local-data/track-colors';

import type { PlanItemDto } from './types';

export type TrackMinutes = { key: string; name: string; color: TrackColorKey; minutes: number };

/**
 * Minutes of today's plan per track, in order of first appearance. Every plan
 * row counts, settled and logged-without-a-block rows included: they are part
 * of today's plan. Rows without a track (or with no length) are skipped.
 */
export function trackMinutesOfPlan(plan: readonly PlanItemDto[]): TrackMinutes[] {
  const byTrack = new Map<string, TrackMinutes>();
  for (const item of plan) {
    if (!item.trackTitle || !item.trackColor || !item.goalId) continue;
    // A logged-habit row spans first session start to last session end: use the logged minutes.
    // Overlapping blocks are summed on purpose: this is planned minutes, not wall-clock time.
    const minutes = item.synthetic
      ? (item.minutes ?? 0)
      : Math.round((Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60_000);
    if (!(minutes > 0)) continue;
    const key = item.goalId;
    const entry = byTrack.get(key);
    if (entry) entry.minutes += minutes;
    else byTrack.set(key, { key, name: item.trackTitle, color: item.trackColor, minutes });
  }
  return [...byTrack.values()];
}
