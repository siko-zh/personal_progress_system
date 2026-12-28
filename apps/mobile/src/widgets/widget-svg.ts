import {
  FLAME_CORE_PATH,
  FLAME_OUTER_PATH,
  SNOWFLAKE_PATHS,
} from '@/components/design/streak-icon-paths';
import type { ThemeColors } from '@/theme/colors';

/**
 * Pure SVG builders for Android home-screen `<SvgWidget>` primitives.
 * Using single inline SVGs for icons, the 10-segment Momentum meter and the
 * 91-cell heatmap keeps Android RemoteViews light and razor-sharp at every DPI.
 */

const XMLNS = 'http://www.w3.org/2000/svg';

/** Two-tone PP2 flame icon (never emoji). */
export function flameSvg(colors: ThemeColors, size = 14): string {
  return (
    `<svg xmlns="${XMLNS}" width="${size}" height="${size}" viewBox="0 0 24 24">` +
    `<path d="${FLAME_OUTER_PATH}" fill="${colors.streakFlame}"/>` +
    `<path d="${FLAME_CORE_PATH}" fill="${colors.streakFlameCore}"/>` +
    '</svg>'
  );
}

/** Six-branch ice-blue PP2 snowflake icon (never emoji). */
export function snowflakeSvg(colors: ThemeColors, size = 14, strokeWidth = 2): string {
  const paths = SNOWFLAKE_PATHS.map(
    (d) =>
      `<path d="${d}" stroke="${colors.streakFreeze}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  ).join('');
  return `<svg xmlns="${XMLNS}" width="${size}" height="${size}" viewBox="0 0 24 24">${paths}</svg>`;
}

/** Crisp play triangle for Focus start/resume actions. */
export function playSvg(fillColor: string, size = 12): string {
  return (
    `<svg xmlns="${XMLNS}" width="${size}" height="${size}" viewBox="0 0 24 24">` +
    `<path d="M7.5 4.8c0-1 1.1-1.6 2-1.1l10.6 7.2c.8.5.8 1.7 0 2.2L9.5 20.3c-.9.5-2-.1-2-1.1V4.8z" fill="${fillColor}"/>` +
    '</svg>'
  );
}

/** Crisp plus mark for quick Log Work actions. */
export function plusSvg(strokeColor: string, size = 14): string {
  return (
    `<svg xmlns="${XMLNS}" width="${size}" height="${size}" viewBox="0 0 24 24">` +
    `<path d="M12 5v14M5 12h14" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" fill="none"/>` +
    '</svg>'
  );
}

/**
 * State mark of a row or tile: a ring, a half-filled minimum, a skip dash, or
 * for `done` a disc of `stroke` with a check in `fill`.
 */
export function markSvg(
  kind: 'open' | 'missed' | 'minimum' | 'skipped' | 'done',
  stroke: string,
  fill: string,
): string {
  let body: string;
  if (kind === 'done') {
    body =
      `<circle cx="12" cy="12" r="12" fill="${stroke}"/>` +
      `<path d="M6 12.5l4 4L18 8" stroke="${fill}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  } else {
    body = `<circle cx="12" cy="12" r="10" fill="${kind === 'minimum' ? fill : 'none'}" stroke="${stroke}" stroke-width="3"/>`;
    if (kind === 'minimum') body += `<path d="M12 6a6 6 0 0 0 0 12z" fill="${stroke}"/>`;
    if (kind === 'skipped') {
      body += `<path d="M8 12h8" stroke="${stroke}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    }
  }
  return `<svg xmlns="${XMLNS}" width="24" height="24" viewBox="0 0 24 24">${body}</svg>`;
}

/** A ring with a play triangle: the tile opens Focus instead of checking in. */
export function playRingSvg(stroke: string): string {
  return (
    `<svg xmlns="${XMLNS}" width="24" height="24" viewBox="0 0 24 24">` +
    `<circle cx="12" cy="12" r="10.5" fill="none" stroke="${stroke}" stroke-width="3"/>` +
    `<path d="M9.5 7.5l7 4.5-7 4.5z" fill="${stroke}"/>` +
    '</svg>'
  );
}

/** The app's day bar: green, golden only when the day's plan is complete. */
export function dayBarSvg(
  ratio: number,
  complete: boolean,
  colors: ThemeColors,
  width: number,
  height: number,
): string {
  const filled = Math.min(1, Math.max(0, ratio)) * width;
  const bar = (w: number, h: number, fill: string) =>
    `<rect x="0" y="0" width="${w.toFixed(2)}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
  return (
    `<svg xmlns="${XMLNS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    bar(width, height, colors.progressTrack) +
    (filled > 0
      ? bar(Math.max(height, filled), height, complete ? colors.accentCtaEdge : colors.successEdge) +
        bar(Math.max(height, filled), height - 2, complete ? colors.accentCta : colors.successFill)
      : '') +
    '</svg>'
  );
}

/**
 * 10-segment PP2 Momentum meter matching `MomentumCard` (segments 1–4 low,
 * 5–7 medium, 8–10 high, partial fill inside the current 10-point band).
 */
export function momentumMeterSvg(
  score: number,
  colors: ThemeColors,
  width = 160,
  height = 7,
): string {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const segments = 10;
  const gap = 3;
  const segWidth = (width - gap * (segments - 1)) / segments;
  const radius = height / 2;
  const rects: string[] = [];

  for (let index = 0; index < segments; index += 1) {
    const x = index * (segWidth + gap);
    const fillRatio = Math.min(1, Math.max(0, (clamped - index * 10) / 10));
    rects.push(
      `<rect x="${x.toFixed(2)}" y="0" width="${segWidth.toFixed(2)}" height="${height}" rx="${radius}" fill="${colors.progressTrack}"/>`,
    );
    if (fillRatio > 0) {
      const fillColor =
        index < 4 ? colors.meterLow : index < 7 ? colors.meterMedium : colors.meterHigh;
      const fillWidth = Math.max(radius * 1.2, segWidth * fillRatio);
      rects.push(
        `<rect x="${x.toFixed(2)}" y="0" width="${Math.min(segWidth, fillWidth).toFixed(2)}" height="${height}" rx="${radius}" fill="${fillColor}"/>`,
      );
    }
  }

  return `<svg xmlns="${XMLNS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${rects.join('')}</svg>`;
}

/**
 * Heatmap cell level matching `ContributionGraph`:
 * `null` = outside range (future day in the final week),
 * `0` = empty, `1` = low (<40), `2` = medium (<70), `3` = high (>=70).
 */
export type HeatmapLevel = 0 | 1 | 2 | 3 | null;

/**
 * Single SVG for a `columns × 7` contribution grid (Mon=row 0 … Sun=row 6,
 * oldest week left → current week right).
 */
export function heatmapGridSvg(
  cells: readonly HeatmapLevel[],
  columns: number,
  colors: ThemeColors,
  width = 284,
  height = 98,
): string {
  const rows = 7;
  const gap = 3;
  const cellW = (width - gap * (columns - 1)) / columns;
  const cellH = (height - gap * (rows - 1)) / rows;
  const radius = Math.min(4, Math.min(cellW, cellH) * 0.3);

  const colorFor = (level: Exclude<HeatmapLevel, null>): string => {
    if (level === 0) return colors.heatmapEmpty;
    if (level === 1) return colors.heatmapLow;
    if (level === 2) return colors.heatmapMedium;
    return colors.heatmapHigh;
  };

  const rects: string[] = [];
  for (let col = 0; col < columns; col += 1) {
    for (let row = 0; row < rows; row += 1) {
      const level = cells[col * rows + row] ?? null;
      if (level === null) continue;
      const x = col * (cellW + gap);
      const y = row * (cellH + gap);
      rects.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cellW.toFixed(2)}" height="${cellH.toFixed(2)}" rx="${radius.toFixed(2)}" fill="${colorFor(level)}"/>`,
      );
    }
  }

  return `<svg xmlns="${XMLNS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${rects.join('')}</svg>`;
}
