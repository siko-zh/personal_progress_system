'use no memo';
// The widget library calls these as plain functions outside React: compiled memo hooks would throw.

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import { trackColors } from '@/theme/track-color';
import type { MomentumWidgetModel } from './momentum-widget-model';
import { color, DEFAULT_SIZE, Label, WidgetFrame, type WidgetSize } from './widget-frame';
import { WIDGET_URIS } from './widget-routes';
import { flameSvg, momentumMeterSvg, snowflakeSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

/** The pace in words needs its own line: tall widgets only. */
const STATE_LINE_HEIGHT = 150;
/** Below this width a track row drops the freeze icon and week count. */
const NARROW = 150;

function bandColor(band: MomentumWidgetModel['band'], colors: ThemeColors): string {
  if (band === 'high') return colors.momentumHigh;
  if (band === 'medium') return colors.momentumMedium;
  return colors.momentumLow;
}

/** Whole track rows that fit under the score, meter and pace line. */
export function momentumTrackRows(height: number): number {
  const taken = height >= STATE_LINE_HEIGHT ? 100 : 78;
  return Math.max(0, Math.floor((height - taken) / 22));
}

/**
 * "Momentum & Streaks" 2×2: big score, 10-segment meter, week delta (never red)
 * and top tracks with SVG flame & freeze icons.
 */
export function MomentumWidget({
  model,
  colors,
  size = DEFAULT_SIZE,
}: {
  model: MomentumWidgetModel;
  colors: ThemeColors;
  size?: WidgetSize;
}) {
  const narrow = size.width < NARROW;

  if (model.onboardingPrompt) {
    return (
      <WidgetFrame colors={colors} style={{ justifyContent: 'center', flexGap: 6 }}>
        {narrow ? null : <Label text={model.title} size={15} tone={colors.textPrimary} font="black" />}
        <Label text={model.onboardingPrompt} size={12} tone={colors.textSecondary} lines={5} />
      </WidgetFrame>
    );
  }

  const meterWidth = Math.max(60, size.width - 28);
  const trackRows = momentumTrackRows(size.height);
  const tracks = model.tracks.slice(0, trackRows);
  const tall = size.height >= STATE_LINE_HEIGHT;

  return (
    <WidgetFrame
      colors={colors}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.progress }}
      accessibilityLabel={`${model.title} ${model.score}`}
      style={{ paddingVertical: 4, flexGap: 3 }}>
      <FlexWidget
        style={{ width: 'match_parent', height: 50, flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
        <Label text={String(model.score)} size={32} tone={bandColor(model.band, colors)} font="black" />
        <FlexWidget style={{ flex: 1, width: 0, flexDirection: 'column' }}>
          {/* A three-digit score on a 2-cell widget leaves no room for the word. */}
          {narrow && model.score >= 100 ? null : (
            <Label text={model.title} size={narrow ? 12 : 15} tone={colors.textPrimary} font="black" />
          )}
          {model.weekChangeLabel ? (
            <Label
              text={model.weekChangeLabel}
              size={12}
              tone={model.weekChangePositive ? colors.statusSuccess : colors.textSecondary}
              font="heavy"
            />
          ) : null}
        </FlexWidget>
      </FlexWidget>

      <SvgWidget
        svg={momentumMeterSvg(model.score, colors, meterWidth, 10)}
        style={{ width: 'match_parent', height: 10 }}
      />

      {tall ? <Label text={model.stateLabel} size={12} tone={colors.textSecondary} /> : null}

      {/* Tall widgets: the tracks sit on the bottom edge. */}
      {tall ? <FlexWidget style={{ flex: 1, height: 0 }} /> : null}

      {tracks.map((track) => (
        <FlexWidget
          key={track.goalId}
          style={{ width: 'match_parent', height: 19, flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
          <FlexWidget
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: color(trackColors(colors, track.color).base),
            }}
          />
          <FlexWidget style={{ flex: 1, width: 0 }}>
            <Label text={track.title} size={12} tone={colors.textPrimary} />
          </FlexWidget>
          {track.active ? (
            <SvgWidget svg={flameSvg(colors, 13)} style={{ width: 13, height: 13 }} />
          ) : null}
          {track.active ? (
            <Label text={String(track.streakDays)} size={12} tone={colors.textPrimary} font="black" />
          ) : null}
          {!narrow && track.freezesHeld > 0 ? (
            <SvgWidget svg={snowflakeSvg(colors, 12, 2.2)} style={{ width: 12, height: 12 }} />
          ) : null}
          {!narrow && track.weekProgress ? (
            <Label text={track.weekProgress} size={12} tone={colors.textSecondary} font="semi" />
          ) : null}
        </FlexWidget>
      ))}

      {model.tracks.length === 0 && tall && !narrow && !model.dormant ? (
        <Label text={model.activeDaysLabel} size={12} tone={colors.textSecondary} font="semi" lines={2} />
      ) : null}
    </WidgetFrame>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderMomentumWidget(model: MomentumWidgetModel, size: WidgetSize = DEFAULT_SIZE) {
  return {
    light: <MomentumWidget model={model} colors={lightColors} size={size} />,
    dark: <MomentumWidget model={model} colors={darkColors} size={size} />,
  };
}
