import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { spacing } from '@/theme/spacing';

export type OptionRowProps = {
  title: string;
  meta?: string | null;
  selected: boolean;
  onSelect: () => void;
  testID: string;
};

export function OptionRow({ title, meta, selected, onSelect, testID }: OptionRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={`${title}. ${meta ?? ''}`.trim()}
      accessibilityState={{ selected, checked: selected }}
      aria-checked={selected}
      onPress={onSelect}
      style={styles.row}>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        color={selected ? theme.colors.accentPrimary : theme.colors.textSecondary}
      />
      <View style={styles.info}>
        <ThemedText variant="body">{title}</ThemedText>
        {meta ? (
          <ThemedText variant="small" color="textSecondary">
            {meta}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: 48,
    paddingVertical: spacing.sm,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
});
