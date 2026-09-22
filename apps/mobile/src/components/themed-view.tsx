import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { ThemeColors } from '@/theme/colors';

export type ThemedViewProps = ViewProps & {
  color?: keyof ThemeColors;
};

export function ThemedView({ style, color, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return <View style={[{ backgroundColor: theme.colors[color ?? 'backgroundPrimary'] }, style]} {...otherProps} />;
}
