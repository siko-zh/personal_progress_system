'use no memo';
// The widget library calls these as plain functions outside React: compiled memo hooks would throw.

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';
import { trackColors } from '@/theme/track-color';
import type { HabitsWidgetItem, HabitsWidgetModel } from './habits-widget-model';
import { color, Label, WidgetFrame } from './widget-frame';
import { TOGGLE_HABIT_ACTION } from './widget-routes';
import { markSvg, playRingSvg } from './widget-svg';

// Loaded only where the widget's native module exists (see ./index.ts).

const ROW_GAP = 6;

/** Whole rows of tiles (at least one); a tile needs 48 dp. */
export function habitRows(height: number): number {
  return Math.max(1, Math.floor((height - 46 + ROW_GAP) / (48 + ROW_GAP)));
}

function HabitTileWidget({ item, colors }: { item: HabitsWidgetItem; colors: ThemeColors }) {
  const palette = item.trackColor ? trackColors(colors, item.trackColor) : null;
  // A minimum counts, but must not look like the full habit: half mark on the open tile.
  const settled = item.status === 'done';
  const skipped = item.status === 'skipped';
  const fill = palette?.fill ?? colors.successFill;
  const on = palette?.on ?? colors.successOn;
  const ring = skipped ? colors.textTertiary : (palette?.base ?? colors.accentPrimary);
  const surface = settled ? fill : (palette?.tint ?? colors.backgroundElevated);
  const frame = settled
    ? (palette?.edge ?? colors.successEdge)
    : skipped
      ? colors.separator
      : (palette?.base ?? colors.separator);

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
        width: 0,
        height: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: color(surface),
        borderRadius: 14,
        borderWidth: settled ? 0 : 2,
        borderBottomWidth: 4,
        borderColor: color(frame),
        paddingHorizontal: 6,
        flexGap: 4,
      }}>
      <FlexWidget style={{ flex: 1, width: 0, flexDirection: 'column' }}>
        <Label
          text={item.title}
          size={13}
          tone={settled ? on : skipped ? colors.textSecondary : colors.textPrimary}
          font="heavy"
        />
        <Label text={item.detail} size={12} tone={settled ? on : colors.textSecondary} font="semi" lines={2} />
      </FlexWidget>
      <SvgWidget
        svg={
          settled
            ? markSvg('done', on, fill)
            : item.status === 'minimum'
              ? markSvg('minimum', ring, palette?.tint ?? colors.accentSoft)
              : item.toggleable || skipped
              ? markSvg(skipped ? 'skipped' : 'open', ring, colors.backgroundElevated)
              : playRingSvg(ring)
        }
        style={{ width: 22, height: 22 }}
      />
    </FlexWidget>
  );
}

/**
 * "Habits Today" 4×2: rows of two track-coloured tiles with 1-tap background
 * check-in for boolean/result habits and Focus launch for timed ones.
 */
export function HabitsWidget({
  model,
  colors,
}: {
  model: HabitsWidgetModel;
  colors: ThemeColors;
}) {
  const rows: HabitsWidgetItem[][] = [];
  for (let index = 0; index < model.items.length; index += 2) {
    rows.push(model.items.slice(index, index + 2));
  }
  const message = model.onboardingPrompt ?? model.empty;

  return (
    <WidgetFrame colors={colors} style={{ paddingHorizontal: 10, paddingVertical: 5, flexGap: 5 }}>
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 24,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 2,
          flexGap: 6,
        }}>
        <FlexWidget style={{ flex: 1, width: 0 }}>
          <Label text={model.title} size={15} tone={colors.textPrimary} font="black" />
        </FlexWidget>
        {model.progressLabel ? (
          <Label
            text={model.more > 0 ? `${model.progressLabel} · +${model.more}` : model.progressLabel}
            size={13}
            tone={colors.textSecondary}
            font="heavy"
          />
        ) : null}
      </FlexWidget>

      {message ? (
        <Label text={message} size={13} tone={colors.textSecondary} lines={2} />
      ) : (
        <FlexWidget
          style={{ flex: 1, height: 0, width: 'match_parent', flexDirection: 'column', flexGap: ROW_GAP }}>
          {rows.map((row) => (
            <FlexWidget
              key={row[0].id}
              style={{ flex: 1, height: 0, width: 'match_parent', flexDirection: 'row', flexGap: ROW_GAP }}>
              {row.map((item) => (
                <HabitTileWidget key={item.id} item={item} colors={colors} />
              ))}
              {row.length === 1 ? <FlexWidget style={{ flex: 1, width: 0 }} /> : null}
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </WidgetFrame>
  );
}

/** Both themes, so the launcher picks the one that matches the system. */
export function renderHabitsWidget(model: HabitsWidgetModel) {
  return {
    light: <HabitsWidget model={model} colors={lightColors} />,
    dark: <HabitsWidget model={model} colors={darkColors} />,
  };
}
