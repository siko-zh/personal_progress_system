import type { TrackColorKey } from '../local-data/track-colors';

type TrackColorToken = `track${Capitalize<TrackColorKey>}${'' | 'Tint' | 'Fill' | 'Edge' | 'On'}`;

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
  /** Meta text on an accentPrimary fill. */
  accentContrastMuted: string;
  /** Blue hero surface for NowCard, Quick Add focus hero and NowWidget (white text in both themes). */
  accentHeroSurface: string;
  accentHeroEdge: string;
  accentHeroText: string;
  accentHeroMuted: string;
  /** Yellow action colour: the screen's main button and +. */
  accentCta: string;
  accentCtaEdge: string;
  accentCtaText: string;
  successFill: string;
  successEdge: string;
  successOn: string;
  separator: string;
  progressTrack: string;
  statusSuccess: string;
  statusWarning: string;
  statusError: string;
  /** Bottom edge of the destructive button. */
  statusErrorEdge: string;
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

/** Saturated fills and their darker edges read the same on light and dark surfaces. */
const sharedColors = {
  accentCta: '#FFD02E',
  accentCtaEdge: '#D9A000',
  accentCtaText: '#4A3500',
  successFill: '#2FCB5B',
  successEdge: '#1FA647',
  successOn: '#06361A',
  trackTealFill: '#19D3C0',
  trackTealEdge: '#0B9C8D',
  trackTealOn: '#003D38',
  trackGreenFill: '#6FD65B',
  trackGreenEdge: '#3F9E2D',
  trackGreenOn: '#0F3D07',
  trackAmberFill: '#D9AE36',
  trackAmberEdge: '#A47D10',
  trackAmberOn: '#362700',
  trackOrangeFill: '#FF8C3A',
  trackOrangeEdge: '#CF5F0C',
  trackOrangeOn: '#431900',
  trackRoseFill: '#FF7DB6',
  trackRoseEdge: '#DB4A8A',
  trackRoseOn: '#560A2E',
  trackVioletFill: '#B490FF',
  trackVioletEdge: '#8459E6',
  trackVioletOn: '#290E63',
  trackBrownFill: '#B98662',
  trackBrownEdge: '#865A38',
  trackBrownOn: '#2B1505',
  trackSlateFill: '#9DB0CC',
  trackSlateEdge: '#6C809E',
  trackSlateOn: '#1B2A40',
};

/** Cool daylight palette. */
export const lightColors: ThemeColors = {
  ...sharedColors,
  backgroundPrimary: '#FAFCFF',
  backgroundSunken: '#EFF4FB',
  backgroundSecondary: '#E6EDF7',
  backgroundElevated: '#FFFFFF',
  textPrimary: '#141C36',
  textSecondary: '#46516B',
  textTertiary: '#525E79',
  accentPrimary: '#1557DC',
  accentFaint: '#EDF4FF',
  accentSoft: '#D9E7FF',
  accentBorder: '#8DB4FF',
  accentContrast: '#FFFFFF',
  accentContrastMuted: '#E6EEFF',
  accentHeroSurface: '#1A5FE8',
  accentHeroEdge: '#0E43B5',
  accentHeroText: '#FFFFFF',
  accentHeroMuted: '#ECF3FF',
  separator: '#D8E2F0',
  progressTrack: '#E1E8F3',
  statusSuccess: '#0B6B37',
  statusWarning: '#8A5200',
  statusError: '#C4283F',
  statusErrorEdge: '#8C1A2C',
  momentumLow: '#525E79',
  momentumMedium: '#2A66D9',
  momentumHigh: '#1557DC',
  meterLow: '#4CC4FF',
  meterMedium: '#1A5FE8',
  meterHigh: '#7A3DFF',
  streakFlame: '#F2600C',
  streakFlameCore: '#FFB703',
  streakFreeze: '#1789C4',
  streakFreezeText: '#0A5F8A',
  streakFreezeTint: '#DDF3FF',
  streakFreezeEdge: '#A9DDF8',
  heatmapEmpty: '#E1E8F3',
  heatmapLow: '#8FDBFF',
  heatmapMedium: '#3E8BFF',
  heatmapHigh: '#1346C4',
  trackTeal: '#0B7470',
  trackTealTint: '#DDF7F4',
  trackGreen: '#2B7430',
  trackGreenTint: '#E3F6E0',
  trackAmber: '#805900',
  trackAmberTint: '#FBF0D3',
  trackOrange: '#A84A00',
  trackOrangeTint: '#FFEBDB',
  trackRose: '#B02A63',
  trackRoseTint: '#FFE6F1',
  trackViolet: '#6340C2',
  trackVioletTint: '#EFE8FF',
  trackBrown: '#7A4F2E',
  trackBrownTint: '#F6EBE2',
  trackSlate: '#465770',
  trackSlateTint: '#E8EEF6',
};

/** Deep navy palette. */
export const darkColors: ThemeColors = {
  ...sharedColors,
  backgroundPrimary: '#101526',
  backgroundSunken: '#0B0F1D',
  backgroundSecondary: '#222B48',
  backgroundElevated: '#1A2138',
  textPrimary: '#F5F8FF',
  textSecondary: '#B3BED6',
  textTertiary: '#9DAAC6',
  accentPrimary: '#7DB0FF',
  accentFaint: '#17223F',
  accentSoft: '#1F2E55',
  accentBorder: '#3F66B0',
  accentContrast: '#0B0F1D',
  accentContrastMuted: '#14284F',
  accentHeroSurface: '#1A5FE8',
  accentHeroEdge: '#0E43B5',
  accentHeroText: '#FFFFFF',
  accentHeroMuted: '#ECF3FF',
  separator: '#2C3757',
  progressTrack: '#2A3453',
  statusSuccess: '#6FE09A',
  statusWarning: '#FFC46B',
  statusError: '#FF8A95',
  statusErrorEdge: '#B84552',
  momentumLow: '#9DAAC6',
  momentumMedium: '#9CC3FF',
  momentumHigh: '#7DB0FF',
  meterLow: '#4CC4FF',
  meterMedium: '#4D8DFF',
  meterHigh: '#A57BFF',
  streakFlame: '#FF7A2E',
  streakFlameCore: '#FFD04D',
  streakFreeze: '#7FD6FF',
  streakFreezeText: '#7FD6FF',
  streakFreezeTint: '#12304A',
  streakFreezeEdge: '#2A5F80',
  heatmapEmpty: '#2A3453',
  heatmapLow: '#1F4A8F',
  heatmapMedium: '#2F7FE8',
  heatmapHigh: '#8FDBFF',
  trackTeal: '#43D9C9',
  trackTealTint: '#123A40',
  trackGreen: '#86DE74',
  trackGreenTint: '#1C3A24',
  trackAmber: '#EDBE5C',
  trackAmberTint: '#3A3018',
  trackOrange: '#FFA75C',
  trackOrangeTint: '#40291B',
  trackRose: '#FF96C4',
  trackRoseTint: '#40203A',
  trackViolet: '#C0A3FF',
  trackVioletTint: '#2E2656',
  trackBrown: '#DDB08C',
  trackBrownTint: '#352A26',
  trackSlate: '#B2C2DA',
  trackSlateTint: '#28324A',
};
