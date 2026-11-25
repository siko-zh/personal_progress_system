import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import { trackColors } from '@/theme/track-color';
import type { HabitsWidgetItem, HabitsWidgetModel } from './habits-widget-model';
import { TOGGLE_HABIT_ACTION } from './widget-routes';
import { checkSvg, playSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

function color(value: string): ColorProp {
  return value as ColorProp;
}

function HabitTileWidget({ item, colors }: { item: HabitsWidgetItem; colors: ThemeColors }) {
  const palette = item.trackColor ? trackColors(colors, item.trackColor) : null;
  const accent = palette ? palette.base : colors.accentPrimary;
  const surface = palette ? palette.tint : colors.backgroundSecondary;
  const settled = item.status === 'done' || item.status === 'minimum';
  const borderColor = settled ? accent : palette ? palette.tint : colors.separator;

  const clickProps = item.toggleable
    ? {
        clickAction: TOGGLE_HABIT_ACTION,
        clickActionData: { habitId: item.id, localDate: item.localDate },
      }
    : {
        clickAction: 'OPEN_URI' as const,
        clickActionData: { uri: item.openUri },
      };

  return (
    <FlexWidget
      {...clickProps}
      accessibilityLabel={`${item.title}, ${item.detail}`}
      style={{
        flex: 1,
        height: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: color(surface),
        borderRadius: 14,
        borderWidth: 1,
        borderColor: color(borderColor),
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexGap: 4,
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
            text={item.title}
            maxLines={1}
            truncate="END"
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: color(item.status === 'skipped' ? colors.textSecondary : colors.textPrimary),
            }}
          />
        </FlexWidget>
        {settled ? (
          <FlexWidget
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: color(accent),
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <SvgWidget
              svg={checkSvg(colors.accentContrast, 11)}
              style={{ width: 11, height: 11 }}
            />
          </FlexWidget>
        ) : item.toggleable ? (
          <FlexWidget
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              borderWidth: 1.5,
              borderColor: color(accent),
            }}
          />
        ) : (
          <SvgWidget svg={playSvg(accent, 11)} style={{ width: 11, height: 11 }} />
        )}
      </FlexWidget>

      <TextWidget
        text={item.detail}
        maxLines={1}
        truncate="END"
        style={{
          fontSize: 11,
          fontWeight: settled ? '600' : '400',
          color: color(settled ? accent : colors.textSecondary),
        }}
      />
    </FlexWidget>
  );
}

/**
 * "Habits Today" 4×2 (PP2): 2×2 grid of track-tinted habit tiles with 1-tap
 * background check-in for boolean/result habits and Focus launch for timed ones.
 */
export function HabitsWidget({
  model,
  colors,
}: {
  model: HabitsWidgetModel;
  colors: ThemeColors;
}) {
  const firstRow = model.items.slice(0, 2);
  const secondRow = model.items.slice(2, 4);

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
        paddingHorizontal: 12,
        paddingVertical: 10,
        flexGap: 6,
      }}>
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 2,
          flexGap: 6,
        }}>
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={model.title}
            maxLines={1}
            style={{ fontSize: 13, fontWeight: '700', color: color(colors.textPrimary) }}
          />
        </FlexWidget>
        {model.progressLabel ? (
          <TextWidget
            text={model.more > 0 ? `${model.progressLabel} · +${model.more}` : model.progressLabel}
            maxLines={1}
            style={{ fontSize: 12, fontWeight: '600', color: color(colors.textSecondary) }}
          />
        ) : null}
      </FlexWidget>

      {model.onboardingPrompt ? (
        <TextWidget
          text={model.onboardingPrompt}
          maxLines={2}
          style={{
            paddingHorizontal: 2,
            fontSize: 12,
            color: color(colors.textSecondary),
          }}
        />
      ) : model.empty ? (
        <TextWidget
          text={model.empty}
          maxLines={2}
          style={{
            paddingHorizontal: 2,
            fontSize: 12,
            color: color(colors.textSecondary),
          }}
        />
      ) : (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', flexGap: 6 }}>
          <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row', flexGap: 6 }}>
            {firstRow.map((item) => (
              <HabitTileWidget key={item.id} item={item} colors={colors} />
            ))}
            {firstRow.length === 1 ? <FlexWidget style={{ flex: 1 }} /> : null}
          </FlexWidget>
          {secondRow.length > 0 ? (
            <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row', flexGap: 6 }}>
              {secondRow.map((item) => (
                <HabitTileWidget key={item.id} item={item} colors={colors} />
              ))}
              {secondRow.length === 1 ? <FlexWidget style={{ flex: 1 }} /> : null}
            </FlexWidget>
          ) : null}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderHabitsWidget(model: HabitsWidgetModel) {
  return {
    light: <HabitsWidget model={model} colors={lightColors} />,
    dark: <HabitsWidget model={model} colors={darkColors} />,
  };
}
