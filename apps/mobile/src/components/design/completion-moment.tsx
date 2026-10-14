import { t, useTranslation } from '@/lib/i18n';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ProgressRail } from './progress-rail';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type CompletionMomentProps = {
  durationLabel: string;
  targetTitle: string;
  goalTitle?: string | null;
  resultNote?: string | null;
  contributionLines?: string[];
  goalRatio?: number | null;
  children?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Quiet satisfaction: the completed action visibly lands in a larger direction. */
export function CompletionMoment({
  durationLabel,
  targetTitle,
  goalTitle,
  resultNote,
  contributionLines = [],
  goalRatio,
  children,
  testID,
  style,
}: CompletionMomentProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={[
        styles.field,
        { backgroundColor: theme.colors.backgroundSunken, borderRadius: theme.radius.xl },
        style,
      ]}>
      <View
        style={[
          styles.ambient,
          { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accentBorder },
        ]}
      />

      <View style={styles.hero}>
        <View style={[styles.checkRing, { borderColor: theme.colors.accentPrimary }]}>
          <View style={[styles.checkCore, { backgroundColor: theme.colors.accentSoft }]}>
            <ThemedText variant="title" color="accentPrimary">✓</ThemedText>
          </View>
        </View>
        <ThemedText variant="section" color="accentPrimary">{t("Session complete")}</ThemedText>
        <ThemedText
          variant="mega"
          color="accentPrimary"
          testID={testID ? `${testID}-duration` : undefined}>
          {durationLabel}
        </ThemedText>
        <ThemedText variant="title" numberOfLines={2} style={styles.centerText}>
          {targetTitle}
        </ThemedText>
      </View>

      <View style={styles.pathBlock}>
        <View style={styles.pathRow}>
          <View style={[styles.pathNode, { backgroundColor: theme.colors.accentPrimary }]} />
          <View style={[styles.pathLine, { backgroundColor: theme.colors.accentBorder }]} />
          <View style={[styles.pathDestination, { borderColor: theme.colors.accentPrimary }]} />
        </View>
        <View style={styles.pathCopy}>
          <ThemedText variant="caption" color="textTertiary">{t("Action → Track")}</ThemedText>
          {goalTitle ? (
            <ThemedText variant="subtitle" numberOfLines={2}>{goalTitle}</ThemedText>
          ) : (
            <ThemedText variant="small" color="textSecondary">{t("This effort is now part of your history.")}</ThemedText>
          )}
          {goalRatio != null ? (
            <ProgressRail
              ratio={goalRatio}
              color="accentPrimary"
              height={10}
              testID={testID ? `${testID}-goal-rail` : undefined}
            />
          ) : null}
          {contributionLines.map((line) => (
            <ThemedText key={line} variant="body" color="accentPrimary">{line}</ThemedText>
          ))}
        </View>
      </View>

      {resultNote ? (
        <View style={[styles.result, { borderTopColor: theme.colors.separator }]}>
          <ThemedText variant="caption" color="textTertiary">{t("Result recorded")}</ThemedText>
          <ThemedText variant="body" color="textSecondary">{resultNote}</ThemedText>
        </View>
      ) : null}

      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, gap: 24, padding: 24, overflow: 'hidden' },
  ambient: { position: 'absolute', width: 280, height: 280, borderRadius: 140, top: -170, alignSelf: 'center', borderWidth: 1, opacity: 0.42, pointerEvents: 'none' },
  hero: { alignItems: 'center', gap: 8, paddingTop: 24 },
  checkRing: { width: 76, height: 76, borderRadius: 38, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  checkCore: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center', maxWidth: 280 },
  pathBlock: { flexDirection: 'row', gap: 16, paddingHorizontal: 8 },
  pathRow: { width: 16, alignItems: 'center', paddingVertical: 5 },
  pathNode: { width: 10, height: 10, borderRadius: 5 },
  pathLine: { width: 2, flex: 1, minHeight: 48 },
  pathDestination: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  pathCopy: { flex: 1, gap: 6 },
  result: { gap: 4, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  actions: { alignSelf: 'stretch', marginTop: 'auto' },
});
