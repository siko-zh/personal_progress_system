import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { keySurface } from '@/components/ui/tactile';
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
  const reducedMotion = useReducedMotion();

  return (
    <View
      accessibilityRole="radiogroup"
      testID={testID}
      style={[
        styles.track,
        {
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.radius.md,
          // Room for the selected segment's edge.
          paddingBottom: 2 + theme.edge.card,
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
                borderRadius: theme.radius.sm,
                paddingHorizontal: theme.spacing.sm,
              },
              selected
                ? keySurface(theme, pressed, reducedMotion)
                : { borderWidth: 2, borderColor: 'transparent', opacity: pressed ? 0.78 : 1 },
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
