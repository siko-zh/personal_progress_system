import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

export type SectionHeaderProps = {
  title: string;
  /** Counter on the right; ignored when `action` is given. */
  meta?: string;
  /** Link on the right. */
  action?: { label: string; onPress: () => void };
  testID?: string;
};

/** Sentence-case section heading in textPrimary; the 10px gap to the content is the caller's. */
export function SectionHeader({ title, meta, action, testID }: SectionHeaderProps) {
  return (
    <View style={styles.row} testID={testID}>
      <ThemedText variant="section" style={styles.title} numberOfLines={1}>
        {title}
      </ThemedText>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          hitSlop={12}
          onPress={action.onPress}
          style={styles.trailing}
          testID={testID ? `${testID}-action` : undefined}>
          <ThemedText variant="small" color="accentPrimary" style={styles.link}>
            {action.label}
          </ThemedText>
        </Pressable>
      ) : meta ? (
        <ThemedText variant="small" color="textTertiary" style={styles.trailing}>
          {meta}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    minWidth: 0,
  },
  trailing: {
    flexShrink: 0,
  },
  link: {
    fontWeight: '600',
  },
});
