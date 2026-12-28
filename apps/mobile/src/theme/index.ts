import { darkColors, lightColors, type ThemeColors } from './colors';
import { edge, edgeShadow, maxContentWidth, radius, shadow, size, spacing } from './spacing';
import { easing, motion } from './motion';
import { typography } from './typography';

export type Theme = {
  colors: ThemeColors;
  spacing: typeof spacing;
  size: typeof size;
  radius: typeof radius;
  shadow: typeof shadow;
  edge: typeof edge;
  typography: typeof typography;
  motion: typeof motion;
  easing: typeof easing;
  maxContentWidth: number;
};

export const lightTheme: Theme = {
  colors: lightColors,
  spacing,
  size,
  radius,
  shadow,
  edge,
  typography,
  motion,
  easing,
  maxContentWidth,
};

export const darkTheme: Theme = {
  colors: darkColors,
  spacing,
  size,
  radius,
  shadow,
  edge,
  typography,
  motion,
  easing,
  maxContentWidth,
};

export type ColorScheme = 'light' | 'dark';

export function themeForScheme(scheme: ColorScheme): Theme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}

export { edge, edgeShadow, shadow, size, spacing, radius, motion, easing, typography };
export type { ThemeColors };
