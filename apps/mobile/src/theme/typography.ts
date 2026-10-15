import { Platform } from 'react-native';

export const fontFamily = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'system-ui, -apple-system, sans-serif',
    serif: 'Georgia, serif',
    rounded: 'system-ui, sans-serif',
    mono: 'ui-monospace, monospace',
  },
});

export type TextVariant =
  | 'display'
  | 'mega'
  | 'hero'
  | 'metric'
  | 'feature'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'small'
  | 'caption'
  | 'section'
  | 'code';

export type TextStyleTokens = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  fontFamily: string;
  letterSpacing?: number;
  fontVariant?: 'tabular-nums'[];
};

export const typography: Record<TextVariant, TextStyleTokens> = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    fontFamily: fontFamily.sans,
    letterSpacing: -0.6,
  },
  /** Signature number only: Momentum, completion duration. */
  mega: {
    fontSize: 64,
    lineHeight: 68,
    fontWeight: '700',
    fontFamily: fontFamily.sans,
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  hero: {
    fontSize: 48,
    lineHeight: 54,
    fontWeight: '700',
    fontFamily: fontFamily.sans,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  /** Large metric (timers, cumulative effort) — tabular, tight. */
  metric: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: '700',
    fontFamily: fontFamily.sans,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  feature: {
    fontSize: 28,
    lineHeight: 33,
    fontWeight: '700',
    fontFamily: fontFamily.sans,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    fontFamily: fontFamily.sans,
    letterSpacing: -0.3,
  },
  subtitle: { fontSize: 17, lineHeight: 24, fontWeight: '600', fontFamily: fontFamily.sans },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400', fontFamily: fontFamily.sans },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400', fontFamily: fontFamily.sans },
  /** 12 px is the smallest size that keeps Cyrillic readable. */
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', fontFamily: fontFamily.sans },
  section: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    fontFamily: fontFamily.sans,
    letterSpacing: 1.4,
  },
  code: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    fontFamily: fontFamily.mono,
    fontVariant: ['tabular-nums'],
  },
};
