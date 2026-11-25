import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import { trackColors } from '@/theme/track-color';
import type { MomentumWidgetModel } from './momentum-widget-model';
import { WIDGET_URIS } from './widget-routes';
import { flameSvg, momentumMeterSvg, snowflakeSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

function color(value: string): ColorProp {
  return value as ColorProp;
}

function bandColor(band: MomentumWidgetModel['band'], colors: ThemeColors): ColorProp {
  if (band === 'high') return color(colors.momentumHigh);
  if (band === 'medium') return color(colors.momentumMedium);
  return color(colors.momentumLow);
}

/**
 * "Momentum & Streaks" 2×2 (PP2): big Momentum score, 10-segment meter,
 * week delta (never red) and top 1–2 tracks with SVG flame & freeze icons.
 */
export function MomentumWidget({
  model,
  colors,
}: {
  model: MomentumWidgetModel;
  colors: ThemeColors;
}) {
  if (model.onboardingPrompt) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          height: 'match_parent',
          width: 'match_parent',
          flexDirection: 'column',
          justifyContent: 'center',
          backgroundColor: color(colors.backgroundElevated),
          borderRadius: 22,
          borderWidth: 1,
          borderColor: color(colors.separator),
          padding: 14,
          flexGap: 6,
        }}>
        <TextWidget
          text={model.title}
          maxLines={1}
          style={{ fontSize: 13, fontWeight: '700', color: color(colors.textPrimary) }}
        />
        <TextWidget
          text={model.onboardingPrompt}
          maxLines={3}
          style={{ fontSize: 12, color: color(colors.textSecondary) }}
        />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.progress }}
      accessibilityLabel={`${model.title} ${model.score}`}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: color(colors.backgroundElevated),
        borderRadius: 22,
        borderWidth: 1,
        borderColor: color(colors.separator),
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexGap: 6,
      }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', flexGap: 4 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text={model.title}
              maxLines={1}
              style={{ fontSize: 11, fontWeight: '600', color: color(colors.textTertiary) }}
            />
          </FlexWidget>
          {model.weekChangeLabel ? (
            <TextWidget
              text={model.weekChangeLabel}
              maxLines={1}
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: color(model.weekChangePositive ? colors.statusSuccess : colors.textSecondary),
              }}
            />
          ) : null}
        </FlexWidget>

        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'flex-end',
            flexGap: 6,
          }}>
          <TextWidget
            text={String(model.score)}
            maxLines={1}
            style={{
              fontSize: 28,
              fontWeight: '700',
              color: bandColor(model.band, colors),
            }}
          />
          <FlexWidget style={{ flex: 1, paddingBottom: 4 }}>
            <TextWidget
              text={model.stateLabel}
              maxLines={1}
              truncate="END"
              style={{ fontSize: 11, fontWeight: '500', color: color(colors.textSecondary) }}
            />
          </FlexWidget>
        </FlexWidget>

        <SvgWidget
          svg={momentumMeterSvg(model.score, colors, 148, 7)}
          style={{ width: 'match_parent', height: 7 }}
        />
      </FlexWidget>

      {model.tracks.length > 0 ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', flexGap: 4 }}>
          {model.tracks.map((track) => (
            <FlexWidget
              key={track.goalId}
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                flexGap: 4,
              }}>
              <FlexWidget
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: color(trackColors(colors, track.color).base),
                }}
              />
              <FlexWidget style={{ flex: 1 }}>
                <TextWidget
                  text={track.title}
                  maxLines={1}
                  truncate="END"
                  style={{ fontSize: 11, fontWeight: '500', color: color(colors.textPrimary) }}
                />
              </FlexWidget>
              {track.active ? (
                <SvgWidget svg={flameSvg(colors, 12)} style={{ width: 12, height: 12 }} />
              ) : null}
              {track.active ? (
                <TextWidget
                  text={String(track.streakDays)}
                  maxLines={1}
                  style={{ fontSize: 11, fontWeight: '700', color: color(colors.streakFlame) }}
                />
              ) : null}
              {track.freezesHeld > 0 ? (
                <SvgWidget svg={snowflakeSvg(colors, 11, 2.2)} style={{ width: 11, height: 11 }} />
              ) : null}
              {track.weekProgress ? (
                <TextWidget
                  text={track.weekProgress}
                  maxLines={1}
                  style={{ fontSize: 10, color: color(colors.textTertiary) }}
                />
              ) : null}
            </FlexWidget>
          ))}
        </FlexWidget>
      ) : (
        <TextWidget
          text={model.activeDaysLabel}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 11, color: color(colors.textSecondary) }}
        />
      )}
    </FlexWidget>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderMomentumWidget(model: MomentumWidgetModel) {
  return {
    light: <MomentumWidget model={model} colors={lightColors} />,
    dark: <MomentumWidget model={model} colors={darkColors} />,
  };
}
