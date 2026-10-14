import type { LocalProfile } from '@/local-data/workspace';

/** Neutral lengths used until the person sets their own (onboarding or profile). */
export const FALLBACK_HABIT_MINUTES = 60;
export const FALLBACK_MINIMUM_MINUTES = 20;
export const FALLBACK_LOGGED_MINUTES = 45;

type SessionPreferences = Pick<LocalProfile, 'defaultSessionMinutes' | 'minimumSessionMinutes'> | null | undefined;

/** Suggested normal and minimum day of a new habit; the minimum never exceeds the normal. */
export function habitMinuteDefaults(profile: SessionPreferences): { normal: number; minimum: number } {
  const normal = profile?.defaultSessionMinutes ?? FALLBACK_HABIT_MINUTES;
  const minimum = Math.min(profile?.minimumSessionMinutes ?? FALLBACK_MINIMUM_MINUTES, normal);
  return { normal, minimum };
}

/** Suggested duration of manually logged work. */
export function loggedMinutesDefault(profile: SessionPreferences): number {
  return profile?.defaultSessionMinutes ?? FALLBACK_LOGGED_MINUTES;
}
