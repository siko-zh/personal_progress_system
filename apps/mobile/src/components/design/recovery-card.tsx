import { t, useTranslation } from '@/lib/i18n';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type RecoveryStep = {
  id: string;
  title: string;
  minutes: number;
  action?: ReactNode;
};

export type RecoveryCardProps = {
  reasons?: string[];
  steps?: RecoveryStep[];
  totalMinutes?: number;
  emptyHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Soft landing — never failure language.
 * Translucent amber field, small next step, history explicitly safe.
 */
export function RecoveryCard({
  reasons = [],
  steps = [],
  totalMinutes,
  emptyHint,
  testID,
  style,
}: RecoveryCardProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.backgroundElevated,
          borderRadius: theme.radius.xl,
          padding: theme.spacing.lg,
          boxShadow: theme.shadow.glowSoft,
          borderColor: theme.colors.accentPrimary,
        },
        style,
      ]}>
      <View style={styles.head}>
        <View
          style={[
            styles.dot,
            { backgroundColor: theme.colors.accentPrimary, opacity: 0.85 },
          ]}
        />
        <ThemedText variant="section" color="accentPrimary">{t("Recovery")}</ThemedText>
      </View>

      <ThemedText variant="title" numberOfLines={2}>{t("Let's make the next step small")}</ThemedText>
      {reasons.length > 0 ? (
        <ThemedText variant="small" color="textTertiary">
          {reasons.join(' · ')}
        </ThemedText>
      ) : null}
      <ThemedText variant="caption" color="textSecondary">{t("Your history stays intact.")}</ThemedText>

      {steps.length === 0 ? (
        <ThemedText variant="small" color="textSecondary">
          {emptyHint ?? t("No minimum steps right now — log any small session to restart.")}
        </ThemedText>
      ) : (
        steps.map((step) => (
          <View key={step.id} style={styles.step}>
            <View style={styles.stepInfo}>
              <ThemedText variant="body">{step.title}</ThemedText>
              <ThemedText variant="caption" color="textTertiary">
                {step.minutes}{t("m minimum")}</ThemedText>
            </View>
            {step.action}
          </View>
        ))
      )}

      {totalMinutes != null && steps.length > 0 ? (
        <ThemedText variant="caption" color="textTertiary">
          {totalMinutes}{t("m together")}</ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    alignSelf: 'stretch',
    borderWidth: StyleSheet.hairlineWidth,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  stepInfo: {
    flex: 1,
    gap: 1,
  },
});
