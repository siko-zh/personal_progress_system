import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type EmptyStateProps = {
  headline: string;
  body?: string;
  actions?: ReactNode;
  /** compact: inside lists. full: screen-level invitation. */
  layout?: 'full' | 'compact';
  testID?: string;
};

/** Invitation with air — never an empty database. */
export function EmptyState({
  headline,
  body,
  actions,
  layout = 'full',
  testID,
}: EmptyStateProps) {
  const theme = useTheme();
  const compact = layout === 'compact';

  return (
    <View
      testID={testID}
      style={
        compact
          ? styles.compact
          : [
              styles.full,
              {
                borderTopColor: theme.colors.accentBorder,
                paddingVertical: theme.spacing.lg,
              },
            ]
      }>
      {!compact ? (
        <View style={styles.trajectory}>
          <View style={[styles.node, { backgroundColor: theme.colors.accentPrimary }]} />
          <View style={[styles.line, { backgroundColor: theme.colors.accentBorder }]} />
          <View style={[styles.node, { borderColor: theme.colors.accentPrimary }]} />
          <View style={[styles.line, { backgroundColor: theme.colors.accentBorder }]} />
          <View style={[styles.destination, { borderColor: theme.colors.accentPrimary }]} />
        </View>
      ) : null}
      <ThemedText
        variant={compact ? 'body' : 'feature'}
        color={compact ? 'textSecondary' : 'textPrimary'}
        style={styles.headline}>
        {headline}
      </ThemedText>
      {body ? (
        <ThemedText variant="small" color="textTertiary" style={styles.body}>
          {body}
        </ThemedText>
      ) : null}
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  full: {
    gap: 10,
    alignSelf: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  compact: {
    gap: 4,
    paddingVertical: 8,
    alignSelf: 'stretch',
  },
  trajectory: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 120,
    marginBottom: 12,
  },
  node: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  line: {
    flex: 1,
    height: 1,
    opacity: 0.75,
  },
  destination: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
  },
  headline: {
    marginTop: 2,
  },
  body: {
    maxWidth: 300,
  },
  actions: {
    gap: 8,
    marginTop: 16,
    alignSelf: 'stretch',
  },
});
