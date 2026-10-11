export const spacing = {
  xs: 4,
  sm: 8,
  sm2: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export type Spacing = typeof spacing;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  full: 9999,
} as const;

export type Radius = typeof radius;

/** CSS boxShadow strings — RN 0.76+. Depth is for floating surfaces only. */
export const shadow = {
  none: 'none',
  sm: '0 1px 2px rgba(0, 0, 0, 0.10)',
  md: '0 4px 14px rgba(0, 0, 0, 0.16)',
  lg: '0 10px 28px rgba(0, 0, 0, 0.22)',
  /** Blue light source — hero objects only (Momentum, Current action). */
  glow: '0 0 0 1px rgba(77, 141, 255, 0.16), 0 12px 40px rgba(77, 141, 255, 0.12)',
  glowSoft: '0 0 0 1px rgba(77, 141, 255, 0.10), 0 6px 20px rgba(77, 141, 255, 0.08)',
} as const;

export type Shadow = typeof shadow;

export const maxContentWidth = 800;
