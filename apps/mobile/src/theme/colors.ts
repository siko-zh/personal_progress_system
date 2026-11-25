import type { TrackColorKey } from '../local-data/track-colors';

type TrackColorToken = `track${Capitalize<TrackColorKey>}` | `track${Capitalize<TrackColorKey>}Tint`;

export type ThemeColors = {
  backgroundPrimary: string;
  backgroundSunken: string;
  backgroundSecondary: string;
  backgroundElevated: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  accentPrimary: string;
  accentFaint: string;
  accentSoft: string;
  accentBorder: string;
  accentContrast: string;
  /** Meta text inside the Now card, on accentPrimary. */
  accentContrastMuted: string;
  /** Deep sapphire hero surface for NowCard, Quick Add focus hero and NowWidget (white text in both themes). */
  accentHeroSurface: string;
  accentHeroText: string;
  accentHeroMuted: string;
  accentHeroButtonSurface: string;
  accentHeroButtonText: string;
  separator: string;
  progressTrack: string;
  statusSuccess: string;
  statusWarning: string;
  statusError: string;
  momentumLow: string;
  momentumMedium: string;
  momentumHigh: string;
  /** Lit segments of the Momentum meter: 1-4, 5-7, 8-10. */
  meterLow: string;
  meterMedium: string;
  meterHigh: string;
  streakFlame: string;
  streakFlameCore: string;
  streakFreeze: string;
  streakFreezeText: string;
  streakFreezeTint: string;
  streakFreezeEdge: string;
} & Record<TrackColorToken, string> & {
  /** Contribution map: empty days stay visible, and the blue steps grow with Momentum. */
  heatmapEmpty: string;
  heatmapLow: string;
  heatmapMedium: string;
  heatmapHigh: string;
};

/** Cool daylight companion to the dark-first system. */
export const lightColors: ThemeColors = {
  backgroundPrimary: '#F7F9FC',
  backgroundSunken: '#EEF2F7',
  backgroundSecondary: '#E8EEF6',
  backgroundElevated: '#FFFFFF',
  textPrimary: '#101828',
  textSecondary: '#475467',
  // Keeps 4.5:1 for 12 px captions on sunken and tinted cards, not only on the page.
  textTertiary: '#5B6678',
  // Darker than the dark theme's blue so small text keeps 4.5:1 on faint/soft accent cards.
  accentPrimary: '#265CC7',
  accentFaint: '#EFF4FF',
  accentSoft: '#D6E4FF',
  accentBorder: '#84ADFF',
  accentContrast: '#FFFFFF',
  separator: '#D9E2EF',
  progressTrack: '#E4EAF2',
  statusSuccess: '#16805A',
  statusWarning: '#A65F00',
  statusError: '#C4324B',
  momentumLow: '#667085',
  // The score and pace label are drawn in band colors, so each must read as text.
  momentumMedium: '#3A6BCB',
  momentumHigh: '#265CC7',
  accentContrastMuted: '#DFE8FB',
  accentHeroSurface: '#265CC7',
  accentHeroText: '#FFFFFF',
  accentHeroMuted: '#DCE7FF',
  accentHeroButtonSurface: '#FFFFFF',
  accentHeroButtonText: '#1E4EB3',
  streakFlame: '#F2600C',
  streakFlameCore: '#FFB703',
  streakFreeze: '#1789C4',
  streakFreezeText: '#0F6F9E',
  streakFreezeTint: '#E8F7FE',
  streakFreezeEdge: '#B9E4FA',
  meterLow: '#BCD2FB',
  meterMedium: '#6F9CF5',
  meterHigh: '#265CC7',
  trackTeal: '#0B7470',
  trackTealTint: '#E2F4F2',
  trackGreen: '#2F7A35',
  trackGreenTint: '#E6F3E6',
  trackAmber: '#8A6100',
  trackAmberTint: '#FBF1D9',
  trackOrange: '#B04E00',
  trackOrangeTint: '#FDEEE2',
  trackRose: '#B8306A',
  trackRoseTint: '#FCEAF2',
  trackViolet: '#6A4BC4',
  trackVioletTint: '#EFEBFC',
  trackBrown: '#7A5230',
  trackBrownTint: '#F5ECE4',
  trackSlate: '#4A5A70',
  trackSlateTint: '#ECEFF3',
  heatmapEmpty: '#E3E8EF',
  heatmapLow: '#BCD2FB',
  heatmapMedium: '#6F9CF5',
  heatmapHigh: '#2E5FCC',
};

/** Near-black + one clear blue light source — dark-first PPS identity. */
export const darkColors: ThemeColors = {
  backgroundPrimary: '#0B0D10',
  backgroundSunken: '#07090C',
  backgroundSecondary: '#151922',
  backgroundElevated: '#1B202B',
  textPrimary: '#F7F9FC',
  textSecondary: '#98A2B3',
  textTertiary: '#828DA0',
  accentPrimary: '#4D8DFF',
  accentFaint: '#101A2B',
  accentSoft: '#17243A',
  accentBorder: '#315EA8',
  accentContrast: '#07090C',
  separator: '#263044',
  progressTrack: '#263044',
  statusSuccess: '#41C98E',
  statusWarning: '#F4B860',
  statusError: '#FF6B78',
  momentumLow: '#828DA0',
  momentumMedium: '#84ADFF',
  momentumHigh: '#4D8DFF',
  accentContrastMuted: '#14284F',
  accentHeroSurface: '#2558C4',
  accentHeroText: '#FFFFFF',
  accentHeroMuted: '#DCE7FF',
  accentHeroButtonSurface: '#F3F7FF',
  accentHeroButtonText: '#1C48AA',
  streakFlame: '#FF7A2E',
  streakFlameCore: '#FFD04D',
  streakFreeze: '#7FD6FF',
  streakFreezeText: '#7FD6FF',
  streakFreezeTint: '#0F2A3A',
  streakFreezeEdge: '#245A78',
  meterLow: '#1F3D73',
  meterMedium: '#3170D9',
  meterHigh: '#7DB0FF',
  trackTeal: '#3FC2B6',
  trackTealTint: '#0F2A2A',
  trackGreen: '#6CC873',
  trackGreenTint: '#152A18',
  trackAmber: '#E3B23C',
  trackAmberTint: '#2D2410',
  trackOrange: '#FF9A4D',
  trackOrangeTint: '#33200F',
  trackRose: '#FF7FB2',
  trackRoseTint: '#341525',
  trackViolet: '#A892FF',
  trackVioletTint: '#221C3D',
  trackBrown: '#D6A77A',
  trackBrownTint: '#2B2118',
  trackSlate: '#A3B1C6',
  trackSlateTint: '#1F2632',
  heatmapEmpty: '#1C2230',
  heatmapLow: '#1F3D73',
  heatmapMedium: '#3170D9',
  heatmapHigh: '#7DB0FF',
};
