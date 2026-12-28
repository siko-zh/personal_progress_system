import { TRACK_COLOR_KEYS } from '../local-data/track-colors';
import { darkColors, lightColors } from './colors';
import { radius, shadow, size, spacing } from './spacing';
import { motion } from './motion';
import { themeForScheme } from './index';
import { trackColors } from './track-color';
import { typography } from './typography';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const REQUIRED_COLOR_KEYS = [
  'backgroundPrimary',
  'backgroundSunken',
  'backgroundSecondary',
  'backgroundElevated',
  'textPrimary',
  'textSecondary',
  'textTertiary',
  'accentPrimary',
  'accentFaint',
  'accentSoft',
  'accentBorder',
  'accentContrast',
  'separator',
  'progressTrack',
  'statusSuccess',
  'statusWarning',
  'statusError',
  'statusErrorEdge',
  'momentumLow',
  'momentumMedium',
  'momentumHigh',
  'accentContrastMuted',
  'accentHeroSurface',
  'accentHeroEdge',
  'accentHeroText',
  'accentHeroMuted',
  'accentCta',
  'accentCtaText',
  'accentCtaEdge',
  'successFill',
  'successEdge',
  'successOn',
  'meterLow',
  'meterMedium',
  'meterHigh',
  'streakFlame',
  'streakFlameCore',
  'streakFreeze',
  'streakFreezeText',
  'streakFreezeTint',
  'streakFreezeEdge',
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

  it('keeps micro text at 11 px or more and captions at 12 px or more so Cyrillic stays readable', () => {
    expect(typography.caption.fontSize).toBeGreaterThanOrEqual(12);
    expect(typography.micro.fontSize).toBeGreaterThanOrEqual(11);
  });

  it('typography scale is consistent', () => {
    for (const variant of Object.values(typography)) {
      expect(variant.fontSize).toBeGreaterThan(0);
      expect(variant.lineHeight).toBeGreaterThanOrEqual(variant.fontSize);
    }
  });

  it('PP2 type scale and sizes', () => {
    expect(typography.score).toMatchObject({ fontSize: 36, lineHeight: 38, letterSpacing: -1 });
    expect(typography.metric).toMatchObject({ fontSize: 28, lineHeight: 32 });
    expect(typography.section).toMatchObject({ fontSize: 15, fontWeight: '700' });
    expect(typography.section).not.toHaveProperty('letterSpacing');
    expect(typography.body.fontWeight).toBe('500');
    expect(radius.lg).toBe(18);
    expect(spacing.md2).toBe(20);
    expect(size.tabbar).toBe(64);
  });

  it('track colors are readable on their tints', () => {
    expect(TRACK_COLOR_KEYS).toHaveLength(8);
    for (const colors of [lightColors, darkColors]) {
      for (const key of TRACK_COLOR_KEYS) {
        const name = key[0].toUpperCase() + key.slice(1);
        const base = colors[`track${name}` as keyof typeof colors];
        const tint = colors[`track${name}Tint` as keyof typeof colors];
        expect(contrastRatio(base, tint)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('text on saturated fills and track tints stays readable', () => {
    for (const colors of [lightColors, darkColors]) {
      expect(contrastRatio(colors.accentCtaText, colors.accentCta)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.successOn, colors.successFill)).toBeGreaterThanOrEqual(4.5);
      for (const key of TRACK_COLOR_KEYS) {
        const { base, tint, fill, on } = trackColors(colors, key);
        expect(contrastRatio(on, fill)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(base, colors.backgroundElevated)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(base, colors.backgroundPrimary)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colors.textPrimary, tint)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colors.textSecondary, tint)).toBeGreaterThanOrEqual(4.5);
      }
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
      expect(contrastRatio(colors.accentContrastMuted, colors.accentPrimary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.accentHeroText, colors.accentHeroSurface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.accentHeroMuted, colors.accentHeroSurface)).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(colors.accentCtaText, colors.accentCta),
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.streakFreezeText, colors.streakFreezeTint)).toBeGreaterThanOrEqual(4.5);
      // Eyebrows and quiet (accent) buttons sit on accent-tinted cards.
      for (const surface of [colors.accentFaint, colors.accentSoft, colors.backgroundSecondary]) {
        expect(contrastRatio(colors.accentPrimary, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('primary text stays readable on primary and elevated surfaces', () => {
    for (const colors of [lightColors, darkColors]) {
      expect(contrastRatio(colors.textPrimary, colors.backgroundPrimary)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(colors.textPrimary, colors.backgroundElevated)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it('secondary and tertiary text stay readable on every surface they appear on', () => {
    for (const colors of [lightColors, darkColors]) {
      for (const textKey of ['textSecondary', 'textTertiary'] as const) {
        for (const surface of [
          colors.backgroundPrimary,
          colors.backgroundElevated,
          colors.backgroundSunken,
          colors.backgroundSecondary,
          colors.accentFaint,
          colors.accentSoft,
        ]) {
          expect(contrastRatio(colors[textKey], surface)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('draws the Momentum score and pace label in readable band colors', () => {
    for (const colors of [lightColors, darkColors]) {
      for (const band of [colors.momentumLow, colors.momentumMedium, colors.momentumHigh]) {
        expect(contrastRatio(band, colors.backgroundElevated)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(band, colors.backgroundPrimary)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

    it('momentum high matches the accent family for a coherent system', () => {
    for (const colors of [lightColors, darkColors]) {
      expect(colors.momentumHigh).toBe(colors.accentPrimary);
    }
  });

  it('matches the bright-style dark foundation', () => {
    expect(darkColors.backgroundSunken).toBe('#0B0F1D');
    expect(darkColors.backgroundPrimary).toBe('#101526');
    expect(darkColors.backgroundSecondary).toBe('#222B48');
    expect(darkColors.backgroundElevated).toBe('#1A2138');
    expect(darkColors.accentPrimary).toBe('#7DB0FF');
    expect(darkColors.separator).toBe('#2C3757');
  });

  it('uses the same blue light source for accent elevation', () => {
    expect(shadow.glow).toContain('77, 141, 255');
    expect(shadow.glowSoft).toContain('77, 141, 255');
    expect(Object.values(shadow).join(' ')).not.toContain('232, 168, 74');
  });

  it('does not use pure black or pure white surfaces', () => {
    for (const colors of [lightColors, darkColors]) {
      expect(colors.backgroundPrimary).not.toBe('#000000');
      expect(colors.backgroundPrimary).not.toBe('#FFFFFF');
    }
  });
});
