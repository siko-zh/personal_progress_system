import { t, useTranslation, systemMessage } from '@/lib/i18n';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type AIProposalField = {
  label: string;
  value: string;
};

export type AIProposalCardProps = {
  title: string;
  fields?: AIProposalField[];
  reason?: string | null;
  warnings?: string[];
  /** confirm is primary — AI never applies silently */
  confirmAction: ReactNode;
  editAction?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * An intelligent recommendation: understood → plan → why → confirm.
 * Visible AI identity, never a chatbot.
 */
export function AIProposalCard({
  title,
  fields = [],
  reason,
  warnings = [],
  confirmAction,
  editAction,
  testID,
  style,
}: AIProposalCardProps) {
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
          borderRadius: theme.radius.lg,
          padding: theme.spacing.lg,
          boxShadow: theme.shadow.sm,
          borderColor: theme.colors.accentPrimary,
        },
        style,
      ]}>
      <View style={styles.identity}>
        <View
          style={[
            styles.aiMark,
            {
              backgroundColor: theme.colors.accentSoft,
              borderColor: theme.colors.accentPrimary,
            },
          ]}>
          <ThemedText variant="caption" color="accentPrimary">{t("AI")}</ThemedText>
        </View>
        <ThemedText variant="caption" color="textTertiary">{t("Proposal · you confirm")}</ThemedText>
      </View>

      <ThemedText variant="title" numberOfLines={2} style={styles.title}>
        {title}
      </ThemedText>

      {fields.length > 0 ? (
        <View style={styles.fields}>
          {fields.map((field) => (
            <View key={field.label} style={styles.fieldRow}>
              <ThemedText variant="small" color="textTertiary">
                {field.label}
              </ThemedText>
              <ThemedText variant="body" color="textPrimary" style={styles.fieldValue}>
                {field.value}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}

      {reason ? (
        <View style={styles.why}>
          <ThemedText variant="caption" color="accentPrimary">{t("Why this?")}</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {reason}
          </ThemedText>
        </View>
      ) : null}

      {warnings.map((warning) => (
        <ThemedText key={systemMessage(warning)} variant="small" color="statusWarning">
          {systemMessage(warning)}
        </ThemedText>
      ))}

      <View style={styles.actions}>
        <View style={styles.primary}>{confirmAction}</View>
        {editAction}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    alignSelf: 'stretch',
    borderWidth: StyleSheet.hairlineWidth,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiMark: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  title: {
    marginTop: -2,
  },
  fields: {
    gap: 8,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 3,
  },
  fieldValue: {
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  why: {
    gap: 4,
    paddingTop: 4,
  },
  actions: {
    gap: 8,
    marginTop: 4,
    alignSelf: 'stretch',
  },
  primary: {
    alignSelf: 'stretch',
  },
});
