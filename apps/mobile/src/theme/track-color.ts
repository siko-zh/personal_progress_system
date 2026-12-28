import type { TrackColorKey } from '../local-data/track-colors';
import type { ThemeColors } from './colors';

const capitalize = <K extends TrackColorKey>(key: K) =>
  (key.charAt(0).toUpperCase() + key.slice(1)) as Capitalize<K>;

/** The single place a stored palette key becomes the current theme's colours. */
export function trackColors(colors: ThemeColors, key: TrackColorKey): {
  base: string;
  tint: string;
  fill: string;
  edge: string;
  on: string;
} {
  const name = capitalize(key);
  return {
    base: colors[`track${name}`],
    tint: colors[`track${name}Tint`],
    fill: colors[`track${name}Fill`],
    edge: colors[`track${name}Edge`],
    on: colors[`track${name}On`],
  };
}
