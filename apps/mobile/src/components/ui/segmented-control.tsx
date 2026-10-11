import { Pressable, StyleSheet, View } from 'react-native';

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
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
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
          borderColor: theme.colors.separator,
          borderRadius: theme.radius.md,
          padding: theme.spacing.xs,
          gap: theme.spacing.xs,
        },
      ]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, selected }}
            onPress={() => onChange(option.value)}
            testID={testID ? `${testID}-${option.value.toLowerCase()}` : undefined}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: selected ? theme.colors.accentPrimary : 'transparent',
                borderRadius: theme.radius.sm,
                opacity: pressed ? 0.78 : 1,
                paddingHorizontal: theme.spacing.sm,
              },
            ]}>
            <ThemedText
              variant="small"
              color={selected ? 'accentContrast' : 'textSecondary'}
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
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
  },
  option: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
