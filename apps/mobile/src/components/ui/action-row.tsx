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
import { tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { edgeShadow } from '@/theme/spacing';

export type ActionRowTone = 'default' | 'accent' | 'transparent';

export type ActionRowProps = {
  title: string;
  description?: string | null;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  tone?: ActionRowTone;
  disabled?: boolean;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Shared row for actions, metadata and settings. */
export function ActionRow({
  title,
  description,
  leading,
  trailing,
  onPress,
  tone = 'default',
  disabled = false,
  accessibilityHint,
  testID,
  style,
}: ActionRowProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const accent = tone === 'accent';
  const transparent = tone === 'transparent';
  const surface = {
    backgroundColor: transparent
      ? 'transparent'
      : accent
        ? theme.colors.accentFaint
        : theme.colors.backgroundElevated,
    borderColor: transparent
      ? 'transparent'
      : accent
        ? theme.colors.accentBorder
        : theme.colors.separator,
    ...(transparent
      ? {}
      : { boxShadow: edgeShadow(accent ? theme.colors.accentBorder : theme.colors.separator, theme.edge.card) }),
  };
  const rowStyle = [
    styles.row,
    surface,
    {
      borderRadius: theme.radius.lg,
      gap: theme.spacing.sm2,
      opacity: disabled ? 0.48 : 1,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    style,
  ];
  const body = (
    <>
      {leading ? (
        <View
          style={[
            styles.leading,
            {
              backgroundColor: accent
                ? theme.colors.accentPrimary
                : theme.colors.backgroundSecondary,
              borderRadius: theme.radius.full,
            },
          ]}>
          {leading}
        </View>
      ) : null}
      <View style={[styles.copy, { gap: theme.spacing.xs }]}>
        <ThemedText variant="headline">{title}</ThemedText>
        {description ? (
          <ThemedText variant="small" color="textSecondary" numberOfLines={2}>
            {description}
          </ThemedText>
        ) : null}
      </View>
      {trailing}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={rowStyle}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        rowStyle,
        transparent
          ? pressed && !disabled && styles.pressed
          : tactileStyle({
              pressed: pressed && !disabled,
              edgeColor: accent ? theme.colors.accentBorder : theme.colors.separator,
              depth: theme.edge.card,
              reducedMotion,
            }),
      ]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  leading: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
  },
  pressed: {
    opacity: 0.76,
  },
});
