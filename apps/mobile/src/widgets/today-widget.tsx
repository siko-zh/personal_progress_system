'use no memo';
// The widget library calls these as plain functions outside React: compiled memo hooks would throw.

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { t } from '@/lib/i18n';
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import { trackColors } from '@/theme/track-color';
import type { TodayWidgetItem, TodayWidgetModel } from './today-widget-model';
import { color, DEFAULT_SIZE, Label, WidgetFrame, type WidgetSize } from './widget-frame';
import { WIDGET_URIS } from './widget-routes';
import { dayBarSvg, flameSvg, markSvg, playSvg, plusSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

const ROW_HEIGHT = 24;
const ROW_GAP = 4;
/** Below this width the streak reminder needs two lines. */
const ONE_LINE_HINT_WIDTH = 420;

/** Whole rows (at least one) under the frame, header and day bar. */
export function todayRows(height: number): number {
  return Math.max(1, Math.floor((height - 75) / (ROW_HEIGHT + ROW_GAP)));
}

/** How many rows the streak reminder costs at this width. */
export function todayHintRows(width: number): number {
  return width < ONE_LINE_HINT_WIDTH ? 2 : 1;
}

function ItemRow({ item, colors }: { item: TodayWidgetItem; colors: ThemeColors }) {
  const palette = item.trackColor ? trackColors(colors, item.trackColor) : null;
  const done = item.status === 'done';
  const fill = palette?.fill ?? colors.successFill;
  const on = palette?.on ?? colors.successOn;
  const ring =
    item.status === 'skipped'
      ? colors.textTertiary
      : (palette?.base ?? (item.status === 'missed' ? colors.statusWarning : colors.accentPrimary));
  const titleTone = done ? on : item.status === 'skipped' ? colors.textSecondary : colors.textPrimary;

  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        height: ROW_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        flexGap: 8,
        ...(done
          ? {
              backgroundColor: color(fill),
              borderRadius: 10,
              borderBottomWidth: 3,
              borderColor: color(palette?.edge ?? colors.successEdge),
            }
          : {}),
      }}>
      <SvgWidget
        svg={
          item.status === 'done'
            ? markSvg('done', on, fill)
            : markSvg(item.status, ring, palette?.tint ?? colors.accentSoft)
        }
        style={{ width: 18, height: 18 }}
      />
      <FlexWidget style={{ flex: 1, width: 0 }}>
        <Label text={item.title} size={13} tone={titleTone} />
      </FlexWidget>
      {item.detail ? (
        <Label text={item.detail} size={12} tone={done ? on : colors.textSecondary} font="semi" />
      ) : null}
    </FlexWidget>
  );
}

/**
 * "Today" 4×2: header with count and yellow "+", the day bar with a Momentum
 * caption, then the running session, a quiet streak reminder and action rows.
 */
export function TodayWidget({
  model,
  colors,
  size = DEFAULT_SIZE,
}: {
  model: TodayWidgetModel;
  colors: ThemeColors;
  size?: WidgetSize;
}) {
  const onboarding = !model.momentumLabel;
  // Frame and padding take 28 dp, the Momentum caption about 78.
  const barWidth = Math.max(40, size.width - 28 - 78);
  const count = model.more > 0 ? `${model.countLabel} · +${model.more}` : model.countLabel;
  // A small empty day gives the bar's line to the "nothing planned" text.
  const showEmpty = model.empty && !(model.activeSessionLabel && size.height < 155);
  const showBar = !onboarding && !(showEmpty && size.height < 130);
  const hintLines = todayHintRows(size.width);

  return (
    <WidgetFrame colors={colors} style={{ paddingTop: 7, paddingBottom: 6, flexGap: ROW_GAP }}>
      <FlexWidget
        style={{ width: 'match_parent', height: 32, flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <FlexWidget style={{ flex: 1, width: 0 }}>
          <Label
            text={size.width < 340 ? t('Today') : model.title}
            size={16}
            tone={colors.textPrimary}
            font="black"
          />
        </FlexWidget>
        {onboarding ? null : <Label text={count} size={13} tone={colors.textSecondary} font="heavy" />}
        {onboarding ? null : (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: WIDGET_URIS.log }}
            accessibilityLabel={t('Log work')}
            style={{
              width: 30,
              height: 32,
              borderRadius: 15,
              borderBottomWidth: 3,
              borderColor: color(colors.accentCtaEdge),
              backgroundColor: color(colors.accentCta),
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <SvgWidget svg={plusSvg(colors.accentCtaText, 16)} style={{ width: 16, height: 16 }} />
          </FlexWidget>
        )}
      </FlexWidget>

      {onboarding ? (
        <Label text={model.doneLabel} size={13} tone={colors.textSecondary} lines={2} />
      ) : null}

      {showBar ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.progress }}
          accessibilityLabel={`${model.doneLabel}, ${model.momentumLabel}`}
          style={{ width: 'match_parent', height: 19, flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget style={{ flex: 1, width: 0 }}>
            {model.dayTotal > 0 ? (
              <SvgWidget
                svg={dayBarSvg(model.dayDone / model.dayTotal, model.dayComplete, colors, barWidth, 8)}
                style={{ width: barWidth, height: 8 }}
              />
            ) : null}
          </FlexWidget>
          <Label text={model.momentumLabel} size={12} tone={colors.textSecondary} />
        </FlexWidget>
      ) : null}

      {model.activeSessionLabel ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.session }}
          accessibilityLabel={model.activeSessionLabel}
          style={{
            width: 'match_parent',
            height: ROW_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: color(colors.accentHeroSurface),
            borderRadius: 10,
            borderBottomWidth: 3,
            borderColor: color(colors.accentHeroEdge),
            paddingHorizontal: 8,
            flexGap: 8,
          }}>
          <SvgWidget svg={playSvg(colors.accentHeroText, 12)} style={{ width: 12, height: 12 }} />
          <FlexWidget style={{ flex: 1, width: 0 }}>
            <Label text={model.activeSessionLabel} size={13} tone={colors.accentHeroText} font="heavy" />
          </FlexWidget>
        </FlexWidget>
      ) : null}

      {model.streakHint ? (
        <FlexWidget
          style={{
            width: 'match_parent',
            height: 19 * hintLines,
            flexDirection: 'row',
            alignItems: 'center',
            flexGap: 5,
          }}>
          <SvgWidget svg={flameSvg(colors, 13)} style={{ width: 13, height: 13 }} />
          <FlexWidget style={{ flex: 1, width: 0 }}>
            <Label text={model.streakHint} size={12} tone={colors.textSecondary} font="semi" lines={hintLines} />
          </FlexWidget>
        </FlexWidget>
      ) : null}

      {showEmpty && model.empty ? <Label text={model.empty} size={13} tone={colors.textSecondary} lines={2} /> : null}

      {model.items.map((item) => (
        <ItemRow key={item.key} item={item} colors={colors} />
      ))}
    </WidgetFrame>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderTodayWidget(model: TodayWidgetModel, size: WidgetSize = DEFAULT_SIZE) {
  return {
    light: <TodayWidget model={model} colors={lightColors} size={size} />,
    dark: <TodayWidget model={model} colors={darkColors} size={size} />,
  };
}
