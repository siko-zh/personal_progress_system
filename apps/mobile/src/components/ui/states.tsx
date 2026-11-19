import { t, useTranslation } from '@/lib/i18n';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function LoadingView({ text = t("Loading…") }: { text?: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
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
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  return (
    <View style={styles.center}>
      <ThemedText variant="headline">{t("Something went wrong")}</ThemedText>
      <ThemedText
        variant="small"
        color="textSecondary"
        style={styles.message}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        selectable>
        {message}
      </ThemedText>
      {onRetry ? <Button title={t("Try again")} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export type EmptyViewProps = {
  title: string;
  hint?: string;
  /** inline: compact block inside a list (no flex dead space) */
  inline?: boolean;
};

export function EmptyView({ title, hint, inline = false }: EmptyViewProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  return (
    <View style={inline ? styles.inline : styles.center}>
      <ThemedText variant={inline ? 'body' : 'headline'} color={inline ? 'textSecondary' : 'textPrimary'}>
        {title}
      </ThemedText>
      {hint ? (
        <ThemedText variant="small" color="textTertiary" style={inline ? undefined : styles.message}>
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
  inline: {
    gap: 4,
    paddingVertical: 8,
  },
  message: {
    textAlign: 'center',
  },
});
