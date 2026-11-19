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
  | 'score'
  | 'metric'
  | 'title'
  | 'headline'
  | 'section'
  | 'body'
  | 'label'
  | 'small'
  | 'caption'
  | 'micro'
  | 'code';

export type TextStyleTokens = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  fontFamily: string;
  letterSpacing?: number;
  fontVariant?: 'tabular-nums'[];
};

const sans = fontFamily.sans;

export const typography: Record<TextVariant, TextStyleTokens> = {
  /** The Momentum score only. */
  score: { fontSize: 36, lineHeight: 38, fontWeight: '700', fontFamily: sans, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  /** Focus timer, accumulated totals. */
  metric: { fontSize: 28, lineHeight: 32, fontWeight: '700', fontFamily: sans, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  /** One per screen: the greeting or page title. */
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', fontFamily: sans, letterSpacing: -0.3 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', fontFamily: sans },
  /** Section headers: textPrimary, sentence case, no tracking. */
  section: { fontSize: 15, lineHeight: 20, fontWeight: '700', fontFamily: sans },
  body: { fontSize: 15, lineHeight: 20, fontWeight: '500', fontFamily: sans },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600', fontFamily: sans },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400', fontFamily: sans },
  /** 12 px is the smallest size that keeps Cyrillic body copy readable. */
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', fontFamily: sans },
  /** Labels only, never sentences. */
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600', fontFamily: sans },
  code: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    fontFamily: fontFamily.mono,
    fontVariant: ['tabular-nums'],
  },
};
