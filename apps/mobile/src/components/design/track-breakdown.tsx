import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { formatMinutes, t, useTranslation } from '@/lib/i18n';
import type { TrackMinutes } from '@/features/today/track-minutes';
import { trackColors } from '@/theme/track-color';

export type TrackBreakdownProps = {
  tracks: readonly TrackMinutes[];
  testID?: string;
};

/** Today's planned minutes by track: one bar, one legend. Nothing planned, nothing shown. */
export function TrackBreakdown({ tracks, testID }: TrackBreakdownProps) {
  "use no memo"; // Duration labels follow the current language.
  useTranslation();
  const theme = useTheme();
  const total = tracks.reduce((sum, track) => sum + track.minutes, 0);
  if (total <= 0) return null;

  return (
    <View testID={testID} style={[styles.root, { borderTopColor: theme.colors.separator }]}>
      <View style={styles.header}>
        <ThemedText variant="caption" color="textSecondary" style={styles.title}>{t('Today by track')}</ThemedText>
        <ThemedText variant="caption" color="textTertiary" style={styles.total}>
          {t('{{0}} planned', formatMinutes(total))}
        </ThemedText>
      </View>
      <View style={styles.bar} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {tracks.map((track, index) => (
          <View
            key={track.key}
            testID={`track-breakdown-segment-${index}`}
            style={{
              flexGrow: track.minutes,
              flexBasis: 0,
              backgroundColor: trackColors(theme.colors, track.color).base,
              borderTopLeftRadius: index === 0 ? 4 : 0,
              borderBottomLeftRadius: index === 0 ? 4 : 0,
              borderTopRightRadius: index === tracks.length - 1 ? 4 : 0,
              borderBottomRightRadius: index === tracks.length - 1 ? 4 : 0,
            }}
          />
        ))}
      </View>
      <View style={styles.legend}>
        {tracks.map((track) => (
          <View key={track.key} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: trackColors(theme.colors, track.color).base }]} />
            <ThemedText variant="caption" color="textSecondary">
              {track.name} · {formatMinutes(track.minutes)}
            </ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  title: { fontWeight: '600', flexShrink: 1 },
  total: { fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', height: 8, gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
});
