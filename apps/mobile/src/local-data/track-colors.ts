/** Palette keys in assignment order; the theme maps keys to colours, data never holds hex. */
export const TRACK_COLOR_KEYS = [
  'teal',
  'green',
  'amber',
  'orange',
  'rose',
  'violet',
  'brown',
  'slate',
] as const;
export type TrackColorKey = (typeof TRACK_COLOR_KEYS)[number];

export const isTrackColorKey = (value: unknown): value is TrackColorKey =>
  (TRACK_COLOR_KEYS as readonly unknown[]).includes(value);

/** First palette key not used by any active track, else the first key. */
export const pickDefaultTrackColor = (activeColors: readonly string[]): TrackColorKey =>
  TRACK_COLOR_KEYS.find((key) => !activeColors.includes(key)) ?? TRACK_COLOR_KEYS[0];

/** Palette key by position from the oldest track (migration 7 and old-backup upgrade). */
export const trackColorByIndex = (index: number): TrackColorKey =>
  TRACK_COLOR_KEYS[index % TRACK_COLOR_KEYS.length];
