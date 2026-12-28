import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { edgeShadow } from '@/theme/spacing';
import { tactileStyle } from '@/components/ui/tactile';

export type ChipTone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

export type ChipProps = {
  label: string;
  tone?: ChipTone;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Quiet metadata / state mark. Accent only for progress-related meaning. */
export function Chip({
  label,
  tone = 'neutral',
  selected = false,
  disabled = false,
  onPress,
  icon,
  testID,
  style,
}: ChipProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  const palette = {
    neutral: {
      bg: selected ? theme.colors.backgroundSecondary : 'transparent',
      fg: selected ? theme.colors.textPrimary : theme.colors.textSecondary,
      border: selected ? theme.colors.textTertiary : theme.colors.separator,
    },
    accent: {
      bg: theme.colors.accentFaint,
      fg: theme.colors.accentPrimary,
      border: theme.colors.accentBorder,
    },
    success: {
      bg: 'transparent',
      fg: theme.colors.statusSuccess,
      border: 'transparent',
    },
    warning: {
      bg: theme.colors.backgroundSecondary,
      fg: theme.colors.statusWarning,
      border: 'transparent',
    },
    error: {
      bg: theme.colors.backgroundSecondary,
      fg: theme.colors.statusError,
      border: 'transparent',
    },
  }[tone];

  const content = (
    <>
      {icon}
      <ThemedText variant="caption" style={{ color: palette.fg }}>
        {label}
      </ThemedText>
    </>
  );

  const baseStyle = [
    styles.chip,
    {
      backgroundColor: palette.bg,
      borderColor: palette.border,
      borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
      boxShadow: selected ? edgeShadow(palette.border, theme.edge.card) : theme.shadow.none,
      borderRadius: theme.radius.full,
      opacity: disabled ? 0.45 : 1,
    },
    style,
  ];

  if (!onPress) {
    return (
      <View style={baseStyle} testID={testID}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        baseStyle,
        styles.interactive,
        selected
          ? tactileStyle({ pressed, edgeColor: palette.border, depth: theme.edge.card, reducedMotion })
          : pressed && styles.pressed,
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.75,
  },
  interactive: {
    minHeight: 48,
    justifyContent: 'center',
  },
});
