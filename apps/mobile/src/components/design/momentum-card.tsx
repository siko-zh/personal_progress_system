import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { countOf, t, useTranslation } from '@/lib/i18n';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { momentumBand } from '@/features/progress/use-momentum';

export type MomentumCardProps = {
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
  mode?: 'hero' | 'compact';
  /** "What Momentum is made of": when given, tapping the card shows it below the meter. */
  details?: ReactNode;
  testID?: string;
};

const SEGMENTS = 12;

function weekChangeText(change: number): string {
  if (change > 0) return t("+{{0}} this week", Math.round(change));
  if (change < 0) return t("{{0}} this week", Math.round(change));
  return t("steady this week");
}

function paceState(score: number): string {
  const band = momentumBand(score);
  if (band === 'high') return t("Strong pace");
  if (band === 'medium') return t("Steady pace");
  return score > 0 ? t("Building pace") : t("Ready to begin");
}

/** Signature PPS field. A new account receives a dormant state, not a giant zero. */
export function MomentumCard({
  score,
  weekChange,
  streak,
  trend7d,
  mode = 'hero',
  details,
  testID,
}: MomentumCardProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const band = momentumBand(score);
  const bandColor: 'momentumHigh' | 'momentumMedium' | 'momentumLow' =
    band === 'high' ? 'momentumHigh' : band === 'medium' ? 'momentumMedium' : 'momentumLow';
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const activeSegments = Math.round((clamped / 100) * SEGMENTS);
  const [expanded, setExpanded] = useState(false);

  if (clamped === 0) {
    return (
      <View
        testID={testID}
        accessibilityRole="summary"
        accessibilityLabel={t("Momentum is ready to begin")}
        style={[
          styles.dormant,
          {
            backgroundColor: theme.colors.accentFaint,
            borderColor: theme.colors.accentBorder,
            borderRadius: theme.radius.lg,
          },
        ]}>
        <View style={[styles.dormantMark, { borderColor: theme.colors.accentBorder }]}>
          <View style={[styles.dormantCore, { backgroundColor: theme.colors.accentPrimary }]} />
        </View>
        <View style={styles.dormantCopy}>
          <ThemedText variant="section" color="accentPrimary">{t("Momentum")}</ThemedText>
          <ThemedText variant="headline">{t("Ready to move")}</ThemedText>
          <ThemedText variant="small" color="textSecondary">{t("Your first completed action will wake this up.")}</ThemedText>
        </View>
      </View>
    );
  }

  const fieldStyle = [
    styles.field,
    mode === 'compact' && styles.compact,
    {
      backgroundColor: theme.colors.backgroundElevated,
      borderColor: theme.colors.accentBorder,
      borderRadius: theme.radius.lg,
      boxShadow: theme.shadow.glow,
    },
  ];
  const summary = t("Momentum {{0}} out of 100, {{1}}", clamped, paceState(score));
  const body = (
    <>
      <View
        style={[
          styles.ambientOrb,
          { borderColor: theme.colors.accentBorder, backgroundColor: theme.colors.accentFaint },
        ]}
      />
      <View style={styles.headingRow}>
        <View style={styles.labelRow}>
          <View style={[styles.energyDot, { backgroundColor: theme.colors.accentPrimary }]} />
          <ThemedText variant="section" color="accentPrimary">{t("Momentum")}</ThemedText>
        </View>
        <ThemedText variant="caption" color={weekChange > 0 ? 'accentPrimary' : 'textSecondary'}>
          {weekChangeText(weekChange)}
        </ThemedText>
      </View>

      <View style={styles.scoreRow}>
        <ThemedText variant={mode === 'compact' ? 'metric' : 'score'} color={bandColor} testID="momentum-score">
          {clamped}
        </ThemedText>
        <View style={styles.paceBlock}>
          <ThemedText variant="headline" color={bandColor}>{paceState(score)}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("7-day average")}{" "}{Math.round(trend7d)}
          </ThemedText>
          <ThemedText variant="caption" color="textTertiary" testID="momentum-streak">
            {streak > 0
              ? t("Streak · {{0}}", countOf(streak, 'day'))
              : t("Pace is built action by action")}
          </ThemedText>
        </View>
      </View>

      <View
        style={styles.segments}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: clamped }}
        testID="momentum-meter">
        {Array.from({ length: SEGMENTS }, (_, index) => (
          <View
            key={index}
            style={[
              styles.segment,
              {
                backgroundColor: index < activeSegments ? theme.colors[bandColor] : theme.colors.progressTrack,
                opacity: index < activeSegments ? 1 : 0.72,
                borderRadius: theme.radius.full,
              },
            ]}
          />
        ))}
      </View>

      {details ? (
        <View style={styles.toggleRow} testID="momentum-breakdown-toggle">
          <ThemedText variant="caption" color="textSecondary">
            {expanded ? t("Hide the breakdown") : t("What Momentum is made of")}
          </ThemedText>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={theme.colors.textSecondary}
          />
        </View>
      ) : null}
      {details && expanded ? (
        <View style={[styles.details, { borderTopColor: theme.colors.separator }]}>{details}</View>
      ) : null}
    </>
  );

  if (!details) {
    return (
      <View testID={testID} accessibilityRole="summary" accessibilityLabel={summary} style={fieldStyle}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={summary}
      accessibilityHint={t("What Momentum is made of")}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded(!expanded)}
      style={fieldStyle}>
      {body}
    </Pressable>
  );
}

/**
 * Today's Momentum as one line under the greeting. Tapping it shows the
 * average, the streak and what Momentum is made of; a drop is only shown
 * there, so Today never leads with a loss (spec §1.3).
 */
export function MomentumLine({
  score,
  weekChange,
  streak,
  trend7d,
  details,
  testID,
}: Omit<MomentumCardProps, 'mode'>) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const band = momentumBand(score);
  const bandColor: 'momentumHigh' | 'momentumMedium' | 'momentumLow' =
    band === 'high' ? 'momentumHigh' : band === 'medium' ? 'momentumMedium' : 'momentumLow';
  const state = clamped === 0 ? t("Ready to move") : paceState(score);
  const facts = [
    `${t("7-day average")} ${Math.round(trend7d)}`,
    streak > 0 ? t("Streak · {{0}}", countOf(streak, 'day')) : null,
    weekChange < 0 ? weekChangeText(weekChange) : null,
  ].filter(Boolean).join(' · ');

  return (
    <View
      style={[
        styles.line,
        {
          backgroundColor: theme.colors.backgroundElevated,
          borderColor: theme.colors.accentBorder,
          borderRadius: theme.radius.lg,
        },
      ]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={clamped === 0 ? t("Momentum is ready to begin") : t("Momentum {{0}} out of 100, {{1}}", clamped, state)}
        accessibilityHint={t("What Momentum is made of")}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        style={styles.lineRow}>
        <View style={[styles.energyDot, { backgroundColor: theme.colors.accentPrimary }]} />
        <ThemedText variant="section" color="accentPrimary">{t("Momentum")}</ThemedText>
        {clamped > 0 ? (
          <ThemedText variant="headline" color={bandColor} testID="momentum-score">{clamped}</ThemedText>
        ) : null}
        <ThemedText variant="small" color="textSecondary" numberOfLines={1} style={styles.lineState}>
          {state}
        </ThemedText>
        {weekChange > 0 ? (
          <ThemedText variant="caption" color="accentPrimary">{weekChangeText(weekChange)}</ThemedText>
        ) : null}
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.textSecondary} />
      </Pressable>
      {expanded ? (
        <View style={[styles.details, styles.lineDetails, { borderTopColor: theme.colors.separator }]} testID="momentum-line-details">
          {clamped > 0 ? <ThemedText variant="caption" color="textSecondary">{facts}</ThemedText> : null}
          {details}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  lineState: { flex: 1 },
  lineDetails: { gap: 12, paddingBottom: 14 },
  field: { alignSelf: 'stretch', gap: 16, padding: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  compact: { gap: 12, padding: 20 },
  ambientOrb: { position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 1, top: -92, right: -48, opacity: 0.62, pointerEvents: 'none' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  energyDot: { width: 7, height: 7, borderRadius: 4 },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  paceBlock: { flex: 1, alignItems: 'flex-end', gap: 2, paddingBottom: 6 },
  segments: { flexDirection: 'row', gap: 4, height: 8 },
  segment: { flex: 1, height: 8 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 24 },
  details: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16 },
  dormant: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth },
  dormantMark: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dormantCore: { width: 8, height: 8, borderRadius: 4 },
  dormantCopy: { flex: 1, gap: 2 },
});
