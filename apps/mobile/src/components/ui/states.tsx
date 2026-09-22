import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function LoadingView({ text = 'Loading…' }: { text?: string }) {
  const theme = useTheme();

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={theme.colors.accentPrimary} />
      <ThemedText variant="small" color="textSecondary">
        {text}
      </ThemedText>
    </View>
  );
}

export type ErrorViewProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorView({ message, onRetry }: ErrorViewProps) {
  return (
    <View style={styles.center}>
      <ThemedText variant="subtitle">Something went wrong</ThemedText>
      <ThemedText variant="small" color="textSecondary" style={styles.message}>
        {message}
      </ThemedText>
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export type EmptyViewProps = {
  title: string;
  hint?: string;
};

export function EmptyView({ title, hint }: EmptyViewProps) {
  return (
    <View style={styles.center}>
      <ThemedText variant="subtitle">{title}</ThemedText>
      {hint ? (
        <ThemedText variant="small" color="textSecondary" style={styles.message}>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  message: {
    textAlign: 'center',
  },
});
