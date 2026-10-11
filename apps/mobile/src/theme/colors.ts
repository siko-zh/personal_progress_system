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
  separator: string;
  progressTrack: string;
  statusSuccess: string;
  statusWarning: string;
  statusError: string;
  momentumLow: string;
  momentumMedium: string;
  momentumHigh: string;
};

/** Cool daylight companion to the dark-first system. */
export const lightColors: ThemeColors = {
  backgroundPrimary: '#F7F9FC',
  backgroundSunken: '#EEF2F7',
  backgroundSecondary: '#E8EEF6',
  backgroundElevated: '#FFFFFF',
  textPrimary: '#101828',
  textSecondary: '#475467',
  textTertiary: '#667085',
  accentPrimary: '#2E6CE6',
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
  momentumMedium: '#6F9CF5',
  momentumHigh: '#2E6CE6',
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
  momentumLow: '#667085',
  momentumMedium: '#84ADFF',
  momentumHigh: '#4D8DFF',
};
