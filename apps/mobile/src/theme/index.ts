import { darkColors, lightColors, type ThemeColors } from './colors';
import { maxContentWidth, radius, shadow, spacing } from './spacing';
import { easing, motion } from './motion';
import { typography } from './typography';

export type Theme = {
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  shadow: typeof shadow;
  typography: typeof typography;
  motion: typeof motion;
  easing: typeof easing;
  maxContentWidth: number;
};

export const lightTheme: Theme = {
  colors: lightColors,
  spacing,
  radius,
  shadow,
  typography,
  motion,
  easing,
  maxContentWidth,
};

export const darkTheme: Theme = {
  colors: darkColors,
  spacing,
  radius,
  shadow,
  typography,
  motion,
  easing,
  maxContentWidth,
};

export type ColorScheme = 'light' | 'dark';

export function themeForScheme(scheme: ColorScheme): Theme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}

export { shadow, spacing, radius, motion, easing, typography };
export type { ThemeColors };
