export const motion = {
  /** press / toggle */
  fast: 150,
  /** element enter/exit, rail fill */
  base: 250,
  /** large surfaces, score settle */
  slow: 400,
} as const;

export type Motion = typeof motion;

export const easing = {
  out: 'ease-out',
  inOut: 'ease-in-out',
} as const;
