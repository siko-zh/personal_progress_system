import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

export type SectionHeaderProps = {
  title: string;
  action?: ReactNode;
  emphasis?: 'quiet' | 'accent';
  testID?: string;
};

/** Whispered structure — never a loud label bar. */
export function SectionHeader({
  title,
  action,
  emphasis = 'quiet',
  testID,
}: SectionHeaderProps) {
  return (
    <View style={styles.row} testID={testID}>
      <ThemedText
        variant="section"
        color={emphasis === 'accent' ? 'accentPrimary' : 'textTertiary'}>
        {title}
      </ThemedText>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  action: {
    marginLeft: 'auto',
  },
});
