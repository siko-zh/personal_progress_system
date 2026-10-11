import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type CardTone = 'raised' | 'accent' | 'flat';

export type CardProps = {
  children: ReactNode;
  tone?: CardTone;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Shared surface.
 * - raised: elevated surface + hairline and quiet depth (default content blocks)
 * - accent: blue-soft panel (current action, recovery, skip guidance)
 * - flat: secondary surface without border (dense rows)
 */
export function Card({ children, tone = 'raised', style, testID }: CardProps) {
  const theme = useTheme();

  const surface =
    tone === 'accent'
      ? {
          backgroundColor: theme.colors.accentFaint,
          borderColor: theme.colors.accentBorder,
          borderWidth: StyleSheet.hairlineWidth,
          boxShadow: theme.shadow.glowSoft,
        }
      : tone === 'flat'
        ? {
            backgroundColor: theme.colors.backgroundSecondary,
            borderColor: 'transparent',
            borderWidth: 0,
          }
        : {
            backgroundColor: theme.colors.backgroundElevated,
            borderColor: theme.colors.separator,
            borderWidth: StyleSheet.hairlineWidth,
            boxShadow: theme.shadow.sm,
          };

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          ...surface,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.md,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    gap: 10,
  },
});
