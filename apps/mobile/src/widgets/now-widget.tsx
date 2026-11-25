import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { t } from '@/lib/i18n';
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import type { NowWidgetModel } from './now-widget-model';
import { playSvg, plusSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

function color(value: string): ColorProp {
  return value as ColorProp;
}

/**
 * "Now / Quick Start" 4×1 (PP2): signature accentPrimary hero strip showing
 * what matters right now with a 1-tap Focus/Timer CTA and quick `+` Log button.
 */
export function NowWidget({ model, colors }: { model: NowWidgetModel; colors: ThemeColors }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: color(colors.accentHeroSurface),
        borderRadius: 22,
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexGap: 8,
      }}>
      <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 2 }}>
        <TextWidget
          text={model.meta ? `${model.eyebrow} · ${model.meta}` : model.eyebrow}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: color(colors.accentHeroMuted),
          }}
        />
        <TextWidget
          text={model.title}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: 14,
            fontWeight: '700',
            color: color(colors.accentHeroText),
          }}
        />
      </FlexWidget>

      {model.onboarding || !model.actionUri ? null : (
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: model.actionUri }}
            accessibilityLabel={model.actionLabel}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: color(colors.accentHeroButtonSurface),
              borderRadius: 14,
              paddingHorizontal: 10,
              paddingVertical: 7,
              flexGap: 5,
            }}>
            <SvgWidget
              svg={playSvg(colors.accentHeroButtonText, 10)}
              style={{ width: 10, height: 10 }}
            />
            <TextWidget
              text={model.actionLabel}
              maxLines={1}
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: color(colors.accentHeroButtonText),
              }}
            />
          </FlexWidget>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: model.logUri }}
            accessibilityLabel={t('Log work')}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              borderWidth: 1,
              borderColor: color(colors.accentHeroMuted),
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <SvgWidget
              svg={plusSvg(colors.accentHeroText, 14)}
              style={{ width: 14, height: 14 }}
            />
          </FlexWidget>
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderNowWidget(model: NowWidgetModel) {
  return {
    light: <NowWidget model={model} colors={lightColors} />,
    dark: <NowWidget model={model} colors={darkColors} />,
  };
}
