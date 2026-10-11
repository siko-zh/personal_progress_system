import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { ThemeColors } from '@/theme/colors';

export type SectionLabelProps = {
  children: ReactNode;
  color?: keyof ThemeColors;
  style?: StyleProp<TextStyle>;
};

/** Quiet section marker used across all screens. Accent is reserved for recovery / primary moments. */
export function SectionLabel({ children, color = 'textTertiary', style }: SectionLabelProps) {
  return (
    <ThemedText variant="section" color={color} style={[styles.label, style]}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  label: {},
});
