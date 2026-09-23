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
  | 'hero'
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
};

export const typography: Record<TextVariant, TextStyleTokens> = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700', fontFamily: fontFamily.sans },
  hero: { fontSize: 48, lineHeight: 56, fontWeight: '700', fontFamily: fontFamily.sans },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700', fontFamily: fontFamily.sans },
  subtitle: { fontSize: 18, lineHeight: 26, fontWeight: '600', fontFamily: fontFamily.sans },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400', fontFamily: fontFamily.sans },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400', fontFamily: fontFamily.sans },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', fontFamily: fontFamily.sans },
  section: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    fontFamily: fontFamily.sans,
    letterSpacing: 1.5,
  },
  code: { fontSize: 14, lineHeight: 20, fontWeight: '400', fontFamily: fontFamily.mono },
};
