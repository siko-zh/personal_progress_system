import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import type { TodayWidgetModel, TodayWidgetStatus } from './today-widget-model';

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

/** "Today" 4×2: date, Momentum, how much is done and the next actions. A tap opens the app. */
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
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexGap: 6,
      }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={model.title}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 14, fontWeight: '700', color: color(colors.textPrimary) }}
          />
        </FlexWidget>
        <TextWidget
          text={model.momentumLabel}
          maxLines={1}
          style={{ fontSize: 13, fontWeight: '600', color: color(colors.accentPrimary) }}
        />
      </FlexWidget>
      <TextWidget text={model.doneLabel} maxLines={1} style={{ fontSize: 12, color: color(colors.textSecondary) }} />
      {model.empty ? (
        <TextWidget text={model.empty} maxLines={2} style={{ fontSize: 13, color: color(colors.textSecondary) }} />
      ) : (
        model.items.map((item) => (
          <FlexWidget key={item.key} style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
            <TextWidget
              text={GLYPHS[item.status]}
              style={{ width: 18, fontSize: 13, fontWeight: '700', color: glyphColor(item.status, colors) }}
            />
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget
                text={item.title}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: 13,
                  color: color(item.status === 'open' || item.status === 'missed' ? colors.textPrimary : colors.textSecondary),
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
        <TextWidget text={`+${model.more}`} style={{ fontSize: 12, color: color(colors.textTertiary) }} />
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
