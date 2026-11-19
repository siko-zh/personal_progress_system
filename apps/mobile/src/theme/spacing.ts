export const spacing = {
  xs: 4,
  sm: 8,
  sm2: 12,
  md: 16,
  md2: 20,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export type Spacing = typeof spacing;

export const radius = {
  xs: 3,
  sm: 8,
  md: 10,
  lg: 12,
  full: 9999,
} as const;

export type Radius = typeof radius;

/** Control and layout sizes. Under 44 px visually: give hitSlop so the touch area stays 44. */
export const size = {
  controlLg: 44,
  controlMd: 40,
  controlSm: 32,
  planRow: 48,
  planTimeCol: 48,
  streakDay: 32,
  tabbar: 64,
} as const;

/** CSS boxShadow strings — RN 0.76+. Depth is for floating surfaces only. */
export const shadow = {
  none: 'none',
  sm: '0 1px 2px rgba(0, 0, 0, 0.10)',
  md: '0 4px 14px rgba(0, 0, 0, 0.16)',
  lg: '0 10px 28px rgba(0, 0, 0, 0.22)',
  /** The + button. */
  // shortcut: one light-only shadow for both themes, switch to '0 4px 16px rgba(77, 141, 255, 0.35)' in dark when the + button gets a dark variant.
  fab: '0 4px 12px rgba(38, 92, 199, 0.30)',
  /** Sheets and menus floating over the page. */
  sheet: '0 10px 28px rgba(0, 0, 0, 0.22)',
  /** Blue light source — hero objects only (Momentum, Current action). */
  glow: '0 0 0 1px rgba(77, 141, 255, 0.16), 0 12px 40px rgba(77, 141, 255, 0.12)',
  glowSoft: '0 0 0 1px rgba(77, 141, 255, 0.10), 0 6px 20px rgba(77, 141, 255, 0.08)',
} as const;

export type Shadow = typeof shadow;

export const maxContentWidth = 800;
