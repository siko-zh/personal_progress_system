import { Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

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

/**
 * Nunito is lighter than the system font, so every step goes one weight bolder.
 * One file is one family: a fontWeight on top would make Android add synthetic bold.
 */
export const fontForWeight = {
  '400': 'Nunito_600SemiBold',
  '500': 'Nunito_700Bold',
  '600': 'Nunito_800ExtraBold',
  '700': 'Nunito_900Black',
} as const;

/** Swaps a style's fontWeight for the matching Nunito family; monospace text is left alone. */
export function withAppFont(style: StyleProp<TextStyle>): TextStyle {
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily === fontFamily.mono) return flat;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: fontForWeight[fontWeight as keyof typeof fontForWeight] ?? fontForWeight['400'] };
}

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
