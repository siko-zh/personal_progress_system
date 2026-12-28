import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { t, useTranslation } from '@/lib/i18n';

import { CountUp } from '@/components/design/count-up';
import { useGrowStyle } from '@/components/design/motion';
import { ThemedText } from '@/components/themed-text';
import { TrackBreakdown } from '@/components/design/track-breakdown';
import { useTheme } from '@/hooks/use-theme';
import { cardSurface } from '@/components/ui/tactile';
import { momentumBand } from '@/features/progress/use-momentum';
import type { TrackMinutes } from '@/features/today/track-minutes';

export type MomentumCardProps = {
  score: number;
  weekChange: number;
  /** Days with an action in the last 7, out of 7. */
  activeDays: number;
  /** "What Momentum is made of": when given, tapping the top of the card shows it. */
  details?: ReactNode;
  /** Today's plan minutes by track; the block is hidden when there are none. */
  tracks?: readonly TrackMinutes[];
  testID?: string;
};

const SEGMENTS = 10;
/** Band edges: the label ends at the right edge of the segment that closes the band. */
const TICKS = { 3: 40, 6: 70 } as const;
const BAND_COLOR = { low: 'momentumLow', medium: 'momentumMedium', high: 'momentumHigh' } as const;

/** Meter colour of segment `index` (0-based): 1-4 low, 5-7 medium, 8-10 high. */
export function meterSegmentColor(index: number): 'meterLow' | 'meterMedium' | 'meterHigh' {
  return index < 4 ? 'meterLow' : index < 7 ? 'meterMedium' : 'meterHigh';
}

/** Share (0..1) of segment `index` that the score fills; each segment is 10 points. */
export function meterSegmentFill(score: number, index: number): number {
  return Math.min(1, Math.max(0, (score - index * 10) / 10));
}

/** One filled segment; they grow one after another. */
function SegmentFill({ index, fill }: { index: number; fill: number }) {
  const theme = useTheme();
  const grow = useGrowStyle('x', index * 45);
  return (
    <Animated.View
      testID={`momentum-segment-fill-${index}`}
      style={[
        {
          width: `${fill * 100}%`,
          height: 12,
          borderRadius: theme.radius.full,
          backgroundColor: theme.colors[meterSegmentColor(index)],
        },
        grow,
      ]}
    />
  );
}

function weekChangeNumber(change: number): string | null {
  const rounded = Math.round(change);
  if (rounded === 0) return null;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

function paceState(score: number): string {
  const band = momentumBand(score);
  if (band === 'high') return t("Strong pace");
  if (band === 'medium') return t("Steady pace");
  return t("Building pace");
}

/**
 * Today's Momentum: the score, its band, the week and a ten-segment meter.
 * The top of the card opens "what Momentum is made of"; a drop is never red.
 * A new account gets a dormant state, not a zero headline.
 */
export function MomentumCard({ score, weekChange, activeDays, details, tracks = [], testID }: MomentumCardProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const dormant = clamped === 0;
  const bandColor = BAND_COLOR[momentumBand(clamped)];
  const state = dormant ? t("Ready to move") : paceState(clamped);
  const changeNumber = weekChangeNumber(weekChange);
  const change = changeNumber ? `${changeNumber} ${t("this week")}` : null;
  const activeText = t("{{0}} of 7 active days", Math.min(7, Math.max(0, Math.round(activeDays))));
  const label = dormant
    ? t("Momentum is ready to begin")
    : [t("Momentum {{0}} out of 100, {{1}}", clamped, state), change, activeText].filter(Boolean).join(', ');

  const top = (
    <>
      <View style={styles.headRow}>
        {dormant ? null : (
          <CountUp value={clamped} format={String} variant="score" color={bandColor} testID="momentum-score" />
        )}
        <View style={styles.headCopy}>
          <ThemedText variant="body" style={styles.bold}>{state}</ThemedText>
          {dormant ? (
            <ThemedText variant="caption" color="textSecondary">{t("Your first completed action will wake this up.")}</ThemedText>
          ) : (
            <View style={styles.captionRow}>
              {changeNumber ? (
                <ThemedText variant="caption" color="textSecondary" testID="momentum-week-change">
                  <ThemedText variant="caption" color={weekChange > 0 ? 'statusSuccess' : 'textSecondary'} style={styles.bold}>
                    {changeNumber}
                  </ThemedText>
                  {` ${t("this week")}`}
                </ThemedText>
              ) : null}
              <ThemedText variant="caption" color="textSecondary" testID="momentum-active-days">
                {change ? `· ${activeText}` : activeText}
              </ThemedText>
            </View>
          )}
        </View>
        {details ? (
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-forward'} size={18} color={theme.colors.textTertiary} />
        ) : null}
      </View>
      <View style={styles.meterBlock} testID="momentum-meter">
        <View style={styles.segments}>
          {Array.from({ length: SEGMENTS }, (_, index) => {
            const fill = meterSegmentFill(clamped, index);
            return (
              <View
                key={index}
                testID={`momentum-segment-${index}`}
                style={[styles.segment, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
                {fill > 0 ? <SegmentFill index={index} fill={fill} /> : null}
              </View>
            );
          })}
        </View>
        <View style={styles.ticks}>
          {Array.from({ length: SEGMENTS }, (_, index) => (
            <View key={index} style={styles.tickCell}>
              {index in TICKS ? (
                <ThemedText variant="micro" color="textTertiary" style={styles.tickText}>
                  {TICKS[index as keyof typeof TICKS]}
                </ThemedText>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </>
  );

  return (
    <View style={[styles.card, cardSurface(theme)]}>
      {details ? (
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={t("What Momentum is made of")}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={styles.top}>
          {top}
        </Pressable>
      ) : (
        <View testID={testID} accessible accessibilityRole="summary" accessibilityLabel={label} style={styles.top}>
          {top}
        </View>
      )}
      {details && expanded ? (
        <View style={[styles.details, { borderTopColor: theme.colors.separator }]} testID="momentum-details">
          {details}
        </View>
      ) : null}
      <TrackBreakdown tracks={tracks} testID="today-track-breakdown" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  top: { gap: 10 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headCopy: { flex: 1, gap: 2 },
  bold: { fontWeight: '600' },
  captionRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 },
  meterBlock: { gap: 2 },
  segments: { flexDirection: 'row', gap: 4, height: 12 },
  segment: { flex: 1, height: 12, overflow: 'hidden' },
  ticks: { flexDirection: 'row', gap: 4, height: 14 },
  tickCell: { flex: 1 },
  tickText: { textAlign: 'right' },
  details: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
});
