import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { t } from '@/lib/i18n';
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import { trackColors } from '@/theme/track-color';
import type { TodayWidgetModel, TodayWidgetStatus } from './today-widget-model';
import { WIDGET_URIS } from './widget-routes';
import { flameSvg, playSvg, plusSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

const GLYPHS: Record<TodayWidgetStatus, string> = {
  open: '○',
  missed: '!',
  done: '✓',
  minimum: '◐',
  skipped: '–',
};

function color(value: string): ColorProp {
  return value as ColorProp;
}

function glyphColor(status: TodayWidgetStatus, colors: ThemeColors): ColorProp {
  switch (status) {
    case 'done':
    case 'minimum':
      return color(colors.statusSuccess);
    case 'missed':
      return color(colors.statusWarning);
    case 'skipped':
      return color(colors.textTertiary);
    default:
      return color(colors.accentPrimary);
  }
}

/**
 * "Today" 4×2 (PP2): date, Momentum pill, quick Log button, active session banner,
 * quiet streak-at-risk reminder, and prioritized actions with track color dots.
 */
export function TodayWidget({ model, colors }: { model: TodayWidgetModel; colors: ThemeColors }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        backgroundColor: color(colors.backgroundElevated),
        borderRadius: 22,
        borderWidth: 1,
        borderColor: color(colors.separator),
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexGap: 5,
      }}>
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          flexGap: 6,
        }}>
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={model.title}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 14, fontWeight: '700', color: color(colors.textPrimary) }}
          />
        </FlexWidget>
        {model.momentumLabel ? (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: WIDGET_URIS.progress }}
            accessibilityLabel={model.momentumLabel}
            style={{
              backgroundColor: color(colors.accentFaint),
              borderRadius: 10,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}>
            <TextWidget
              text={model.momentumLabel}
              maxLines={1}
              style={{ fontSize: 12, fontWeight: '600', color: color(colors.accentPrimary) }}
            />
          </FlexWidget>
        ) : null}
        {model.momentumLabel ? (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: WIDGET_URIS.log }}
            accessibilityLabel={t('Log work')}
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: color(colors.backgroundSecondary),
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <SvgWidget
              svg={plusSvg(colors.accentPrimary, 13)}
              style={{ width: 13, height: 13 }}
            />
          </FlexWidget>
        ) : null}
      </FlexWidget>

      <TextWidget
        text={model.doneLabel}
        maxLines={1}
        style={{ fontSize: 12, color: color(colors.textSecondary) }}
      />

      {model.activeSessionLabel ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.session }}
          accessibilityLabel={model.activeSessionLabel}
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: color(colors.accentSoft),
            borderRadius: 10,
            paddingHorizontal: 8,
            paddingVertical: 4,
            flexGap: 6,
          }}>
          <SvgWidget
            svg={playSvg(colors.accentPrimary, 10)}
            style={{ width: 10, height: 10 }}
          />
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text={model.activeSessionLabel}
              maxLines={1}
              truncate="END"
              style={{ fontSize: 12, fontWeight: '600', color: color(colors.accentPrimary) }}
            />
          </FlexWidget>
        </FlexWidget>
      ) : null}

      {model.streakHint ? (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            flexGap: 5,
          }}>
          <SvgWidget svg={flameSvg(colors, 13)} style={{ width: 13, height: 13 }} />
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text={model.streakHint}
              maxLines={1}
              truncate="END"
              style={{ fontSize: 11, color: color(colors.textSecondary) }}
            />
          </FlexWidget>
        </FlexWidget>
      ) : null}

      {model.empty ? (
        <TextWidget
          text={model.empty}
          maxLines={2}
          style={{ fontSize: 13, color: color(colors.textSecondary) }}
        />
      ) : (
        model.items.map((item) => (
          <FlexWidget
            key={item.key}
            style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
            <TextWidget
              text={GLYPHS[item.status]}
              style={{
                width: 16,
                fontSize: 13,
                fontWeight: '700',
                color: glyphColor(item.status, colors),
              }}
            />
            {item.trackColor ? (
              <FlexWidget
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  marginRight: 6,
                  backgroundColor: color(trackColors(colors, item.trackColor).base),
                }}
              />
            ) : null}
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget
                text={item.title}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: 13,
                  color: color(
                    item.status === 'open' || item.status === 'missed'
                      ? colors.textPrimary
                      : colors.textSecondary,
                  ),
                }}
              />
            </FlexWidget>
            {item.detail ? (
              <TextWidget
                text={item.detail}
                maxLines={1}
                style={{ marginLeft: 8, fontSize: 12, color: color(colors.textTertiary) }}
              />
            ) : null}
          </FlexWidget>
        ))
      )}

      {model.more > 0 ? (
        <TextWidget
          text={`+${model.more}`}
          style={{ fontSize: 12, color: color(colors.textTertiary) }}
        />
      ) : null}
    </FlexWidget>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderTodayWidget(model: TodayWidgetModel) {
  return {
    light: <TodayWidget model={model} colors={lightColors} />,
    dark: <TodayWidget model={model} colors={darkColors} />,
  };
}
