import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
};

export type SegmentedControlProps<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
  style,
}: SegmentedControlProps<T>) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      testID={testID}
      style={[
        styles.track,
        {
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.radius.md,
        },
        style,
      ]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, selected }}
            hitSlop={6}
            onPress={() => onChange(option.value)}
            testID={testID ? `${testID}-${option.value.toLowerCase()}` : undefined}
            style={({ pressed }) => [
              styles.option,
              {
                minHeight: theme.size.controlSm,
                backgroundColor: selected ? theme.colors.backgroundElevated : 'transparent',
                borderRadius: theme.radius.sm,
                opacity: pressed ? 0.78 : 1,
                paddingHorizontal: theme.spacing.sm,
              },
            ]}>
            <ThemedText
              variant="small"
              color={selected ? 'textPrimary' : 'textSecondary'}
              numberOfLines={1}
              style={styles.label}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 2,
    gap: 2,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
