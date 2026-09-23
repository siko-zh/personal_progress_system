import { darkColors, lightColors } from './colors';
import { radius, spacing } from './spacing';
import { motion } from './motion';
import { themeForScheme } from './index';
import { typography } from './typography';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const REQUIRED_COLOR_KEYS = [
  'backgroundPrimary',
  'backgroundSecondary',
  'textPrimary',
  'textSecondary',
  'accentPrimary',
  'accentSoft',
  'accentContrast',
  'statusSuccess',
  'statusWarning',
  'statusError',
  'momentumLow',
  'momentumMedium',
  'momentumHigh',
] as const;

function luminance(hex: string): number {
  const rgb = [0, 2, 4].map((i) => {
    const channel = parseInt(hex.slice(i + 1, i + 3), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('design tokens', () => {
  it('light and dark palettes expose the same keys', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it('contains all required semantic color keys', () => {
    for (const key of REQUIRED_COLOR_KEYS) {
      expect(lightColors).toHaveProperty(key);
      expect(darkColors).toHaveProperty(key);
    }
  });

  it('uses only valid hex colors, no raw values elsewhere', () => {
    for (const colors of [lightColors, darkColors]) {
      for (const value of Object.values(colors)) {
        expect(value).toMatch(HEX_COLOR);
      }
    }
  });

  it('themeForScheme resolves the matching palette', () => {
    expect(themeForScheme('light').colors).toBe(lightColors);
    expect(themeForScheme('dark').colors).toBe(darkColors);
  });

  it('spacing and radius are positive', () => {
    for (const value of [...Object.values(spacing), ...Object.values(radius)]) {
      expect(value).toBeGreaterThan(0);
    }
  });

  it('typography scale is consistent', () => {
    for (const variant of Object.values(typography)) {
      expect(variant.fontSize).toBeGreaterThan(0);
      expect(variant.lineHeight).toBeGreaterThanOrEqual(variant.fontSize);
    }
  });

  it('motion durations are positive', () => {
    for (const value of Object.values(motion)) {
      expect(value).toBeGreaterThan(0);
    }
  });

  it('accent text stays readable on surfaces and fills', () => {
    for (const colors of [lightColors, darkColors]) {
      expect(contrastRatio(colors.accentPrimary, colors.backgroundPrimary)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(colors.accentContrast, colors.accentPrimary)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });
});
