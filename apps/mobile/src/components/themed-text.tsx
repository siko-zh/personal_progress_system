import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { ThemeColors } from '@/theme/colors';
import { withAppFont, type TextVariant } from '@/theme/typography';

export type ThemedTextProps = TextProps & {
  variant?: TextVariant;
  color?: keyof ThemeColors;
};

export function ThemedText({ style, variant = 'body', color, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={withAppFont([
        theme.typography[variant],
        { color: theme.colors[color ?? 'textPrimary'] },
        style,
      ])}
      {...rest}
    />
  );
}
