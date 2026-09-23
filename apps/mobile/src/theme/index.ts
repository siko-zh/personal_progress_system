import { darkColors, lightColors, type ThemeColors } from './colors';
import { elevation, maxContentWidth, radius, spacing } from './spacing';
import { motion } from './motion';
import { typography } from './typography';

export type Theme = {
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  elevation: typeof elevation;
  typography: typeof typography;
  motion: typeof motion;
  maxContentWidth: number;
};

export const lightTheme: Theme = {
  colors: lightColors,
  spacing,
  radius,
  elevation,
  typography,
  motion,
  maxContentWidth,
};

export const darkTheme: Theme = {
  colors: darkColors,
  spacing,
  radius,
  elevation,
  typography,
  motion,
  maxContentWidth,
};

export type ColorScheme = 'light' | 'dark';

export function themeForScheme(scheme: ColorScheme): Theme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}
