'use no memo';
// The widget library calls these as plain functions outside React: compiled memo hooks would throw.

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { t } from '@/lib/i18n';
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import type { NowWidgetModel } from './now-widget-model';
import { color, DEFAULT_SIZE, Label, WidgetFrame, type WidgetSize } from './widget-frame';
import { WIDGET_URIS } from './widget-routes';
import { playSvg, plusSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

/**
 * "Now / Quick Start" 4×1: blue hero card showing what matters right now with a
 * yellow Focus/Timer button and a round "+" Log button.
 */
export function NowWidget({
  model,
  colors,
  size = DEFAULT_SIZE,
}: {
  model: NowWidgetModel;
  colors: ThemeColors;
  size?: WidgetSize;
}) {
  // Narrow widgets keep the room for the title: the button shows only its icon.
  const compact = size.width < 360;
  // A short widget keeps the eyebrow only above a real name; app sentences need both lines.
  const named = !model.onboarding && model.actionUri !== WIDGET_URIS.focusNew;
  const tall = size.height >= 76;
  const showEyebrow = tall || (size.height >= 56 && named);

  return (
    <WidgetFrame
      colors={colors}
      surface={colors.accentHeroSurface}
      edge={colors.accentHeroEdge}
      style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
      <FlexWidget style={{ flex: 1, width: 0, flexDirection: 'column' }}>
        {showEyebrow ? <Label text={model.eyebrow} size={12} tone={colors.accentHeroMuted} /> : null}
        <Label
          text={model.title}
          size={16}
          tone={colors.accentHeroText}
          font="black"
          lines={size.height >= 52 && (tall || !showEyebrow) ? 2 : 1}
        />
      </FlexWidget>

      {model.onboarding || !model.actionUri ? null : (
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: model.actionUri }}
            accessibilityLabel={model.actionLabel}
            style={{
              height: 32,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: color(colors.accentCta),
              borderRadius: 14,
              borderBottomWidth: 4,
              borderColor: color(colors.accentCtaEdge),
              paddingHorizontal: 12,
              flexGap: 6,
            }}>
            <SvgWidget svg={playSvg(colors.accentCtaText, 12)} style={{ width: 12, height: 12 }} />
            {compact ? null : (
              <Label text={model.actionLabel} size={13} tone={colors.accentCtaText} font="heavy" />
            )}
          </FlexWidget>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: model.logUri }}
            accessibilityLabel={t('Log work')}
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              borderWidth: 2,
              borderColor: color(colors.accentHeroMuted),
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <SvgWidget svg={plusSvg(colors.accentHeroText, 16)} style={{ width: 16, height: 16 }} />
          </FlexWidget>
        </FlexWidget>
      )}
    </WidgetFrame>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderNowWidget(model: NowWidgetModel, size: WidgetSize = DEFAULT_SIZE) {
  return {
    light: <NowWidget model={model} colors={lightColors} size={size} />,
    dark: <NowWidget model={model} colors={darkColors} size={size} />,
  };
}
