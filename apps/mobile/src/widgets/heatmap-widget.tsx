'use no memo';
// The widget library calls these as plain functions outside React: compiled memo hooks would throw.

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import type { HeatmapWidgetModel } from './heatmap-widget-model';
import { DEFAULT_SIZE, Label, WidgetFrame, type WidgetSize } from './widget-frame';
import { WIDGET_URIS } from './widget-routes';
import { heatmapGridSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

/** Below this width the total does not fit beside the title and goes under it. */
const ONE_LINE_HEADER_WIDTH = 420;
/** Below this height there is no room for the total under the title. */
const STACKED_HEADER_HEIGHT = 130;

/**
 * "Activity Heatmap" 4×2: 18-week Mon–Sun Momentum contribution map rendered as
 * a single `<SvgWidget>` to stay fast inside Android RemoteViews.
 */
export function HeatmapWidget({
  model,
  colors,
  size = DEFAULT_SIZE,
}: {
  model: HeatmapWidgetModel;
  colors: ThemeColors;
  size?: WidgetSize;
}) {
  if (model.onboardingPrompt) {
    return (
      <WidgetFrame colors={colors} style={{ justifyContent: 'center', flexGap: 6 }}>
        <Label text={model.title} size={15} tone={colors.textPrimary} font="black" />
        <Label text={model.onboardingPrompt} size={12} tone={colors.textSecondary} lines={2} />
      </WidgetFrame>
    );
  }

  const narrow = size.width < ONE_LINE_HEADER_WIDTH;
  const stacked = narrow && size.height >= STACKED_HEADER_HEIGHT;
  // The SVG keeps its proportions, so it is drawn at the real free size:
  // frame 4 + padding 24 across; frame 7 + padding 14 + gap 6 + header down.
  const gridWidth = Math.max(60, size.width - 28);
  const gridHeight = Math.max(30, size.height - 27 - (stacked ? 43 : 24));

  return (
    <WidgetFrame
      colors={colors}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.progress }}
      accessibilityLabel={`${model.title}, ${model.summaryLabel}`}
      style={{ paddingVertical: 7, flexGap: 6 }}>
      {stacked ? (
        <FlexWidget style={{ width: 'match_parent', height: 43, flexDirection: 'column' }}>
          <Label text={model.title} size={15} tone={colors.textPrimary} font="black" />
          <Label text={model.summaryLabel} size={12} tone={colors.textSecondary} />
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{ width: 'match_parent', height: 24, flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
          <Label text={model.title} size={15} tone={colors.textPrimary} font="black" />
          {narrow ? null : (
            <FlexWidget style={{ flex: 1, width: 0 }}>
              <Label text={model.summaryLabel} size={12} tone={colors.textSecondary} align="right" />
            </FlexWidget>
          )}
        </FlexWidget>
      )}

      <SvgWidget
        svg={heatmapGridSvg(model.cells, model.columns, colors, gridWidth, gridHeight)}
        style={{ width: 'match_parent', height: gridHeight }}
      />
    </WidgetFrame>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderHeatmapWidget(model: HeatmapWidgetModel, size: WidgetSize = DEFAULT_SIZE) {
  return {
    light: <HeatmapWidget model={model} colors={lightColors} size={size} />,
    dark: <HeatmapWidget model={model} colors={darkColors} size={size} />,
  };
}
