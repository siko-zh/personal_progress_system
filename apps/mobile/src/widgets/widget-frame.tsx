'use no memo';
// The widget library calls these as plain functions outside React: compiled memo hooks would throw.

import { PixelRatio } from 'react-native';
import { FlexWidget, TextWidget, type ColorProp, type FlexWidgetProps } from 'react-native-android-widget';

import { t } from '@/lib/i18n';
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors';

/** Widget size in dp. */
export type WidgetSize = { width: number; height: number };

/** A 4×2 widget, used when the launcher reports no size. */
export const DEFAULT_SIZE: WidgetSize = { width: 320, height: 160 };

export function color(value: string): ColorProp {
  return value as ColorProp;
}

/** Asset file names (see `fonts` in app.json); never add fontWeight, Android would fake-bold. */
const FONTS = {
  semi: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export function Label({
  text,
  size,
  tone,
  font = 'bold',
  lines = 1,
  align,
}: {
  text: string;
  size: number;
  tone: string;
  font?: keyof typeof FONTS;
  lines?: number;
  align?: 'right';
}) {
  return (
    <TextWidget
      text={text}
      maxLines={lines}
      truncate="END"
      style={{
        // shortcut: system font growth stops at 1.15 because row heights are fixed; size rows by scale to lift it.
        fontSize: size * Math.min(1, 1.15 / PixelRatio.getFontScale()),
        fontFamily: FONTS[font],
        color: color(tone),
        ...(align ? { textAlign: align, width: 'match_parent' } : {}),
      }}
    />
  );
}

type FrameProps = Omit<FlexWidgetProps, 'style'> & {
  colors: ThemeColors;
  style?: FlexWidgetProps['style'];
  surface?: string;
  edge?: string;
};

/** The app's volumetric card: 2 px frame and a darker 5 px bottom edge. */
export function WidgetFrame({ colors, style, surface, edge, children, ...rest }: FrameProps) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      {...rest}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        backgroundColor: color(surface ?? colors.backgroundElevated),
        borderRadius: 22,
        borderWidth: 2,
        borderBottomWidth: 5,
        borderColor: color(edge ?? colors.separator),
        paddingHorizontal: 12,
        ...style,
      }}>
      {children}
    </FlexWidget>
  );
}

function FallbackWidget({ colors }: { colors: ThemeColors }) {
  return (
    <WidgetFrame colors={colors} style={{ justifyContent: 'center', paddingHorizontal: 10 }}>
      <Label text={t('Open the app to update the widget')} size={12} tone={colors.textPrimary} lines={5} />
    </WidgetFrame>
  );
}

/** Shown instead of a blank widget when building one fails. */
export function renderFallbackWidget() {
  return {
    light: <FallbackWidget colors={lightColors} />,
    dark: <FallbackWidget colors={darkColors} />,
  };
}
