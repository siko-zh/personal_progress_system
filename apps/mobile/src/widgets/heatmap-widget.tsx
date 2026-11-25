import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import type { HeatmapWidgetModel } from './heatmap-widget-model';
import { WIDGET_URIS } from './widget-routes';
import { heatmapGridSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

function color(value: string): ColorProp {
  return value as ColorProp;
}

/**
 * "Activity Heatmap" 4×2 (PP2): 18-week Mon–Sun Momentum contribution map
 * rendered as a single crisp `<SvgWidget>` to stay fast inside Android RemoteViews.
 */
export function HeatmapWidget({
  model,
  colors,
}: {
  model: HeatmapWidgetModel;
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
          maxLines={2}
          style={{ fontSize: 12, color: color(colors.textSecondary) }}
        />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.progress }}
      accessibilityLabel={`${model.title}, ${model.summaryLabel}`}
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
        paddingVertical: 11,
        flexGap: 6,
      }}>
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          flexGap: 8,
        }}>
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={model.title}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 13, fontWeight: '700', color: color(colors.textPrimary) }}
          />
        </FlexWidget>
        <TextWidget
          text={model.summaryLabel}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 11, fontWeight: '500', color: color(colors.textSecondary) }}
        />
      </FlexWidget>

      <FlexWidget
        style={{
          flex: 1,
          width: 'match_parent',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <SvgWidget
          svg={heatmapGridSvg(model.cells, model.columns, colors, 292, 104)}
          style={{ width: 'match_parent', height: 'match_parent' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderHeatmapWidget(model: HeatmapWidgetModel) {
  return {
    light: <HeatmapWidget model={model} colors={lightColors} />,
    dark: <HeatmapWidget model={model} colors={darkColors} />,
  };
}
