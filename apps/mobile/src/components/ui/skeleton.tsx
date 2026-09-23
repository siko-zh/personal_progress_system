import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { spacing } from '@/theme/spacing';

function PlaceholderBlock({ width, height }: { width: DimensionValue; height: number }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.block,
        {
          width,
          height,
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.radius.sm,
        },
      ]}
    />
  );
}

export function LoadingSkeleton({
  rows = 4,
  style,
}: {
  rows?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.list, style]} testID="loading-skeleton">
      <PlaceholderBlock width="45%" height={14} />
      <PlaceholderBlock width="100%" height={64} />
      {Array.from({ length: rows }, (_, index) => (
        <PlaceholderBlock key={index} width="100%" height={48} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    gap: spacing.sm2,
    paddingVertical: spacing.sm,
  },
  block: {},
});
