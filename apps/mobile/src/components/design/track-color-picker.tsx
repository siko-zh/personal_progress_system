import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { edgeShadow } from '@/theme/spacing';
import { t, useTranslation } from '@/lib/i18n';
import { TRACK_COLOR_KEYS, type TrackColorKey } from '@/local-data/track-colors';
import { trackColors } from '@/theme/track-color';
import { TrackTag } from './track-tag';

export type TrackColorPickerProps = {
  value: TrackColorKey;
  onChange: (key: TrackColorKey) => void;
  /** Name shown in the live preview tag. */
  trackName: string;
  testID?: string;
};

const NAMES: Record<TrackColorKey, string> = {
  teal: 'Teal',
  green: 'Green',
  amber: 'Amber',
  orange: 'Orange',
  rose: 'Rose',
  violet: 'Violet',
  brown: 'Brown',
  slate: 'Slate',
};

/** Eight palette discs arranged in a balanced 4×2 grid; there is no blue, blue is the accent. */
export function TrackColorPicker({ value, onChange, trackName, testID = 'track-color-picker' }: TrackColorPickerProps) {
  "use no memo"; // Copy follows the current language.
  useTranslation();
  const theme = useTheme();
  const rows = [TRACK_COLOR_KEYS.slice(0, 4), TRACK_COLOR_KEYS.slice(4, 8)];
  return (
    <View style={styles.container} testID={testID}>
      <ThemedText variant="small" color="textSecondary">{t('Track color')}</ThemedText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('Track color')} style={styles.grid}>
        {rows.map((rowKeys, rowIndex) => (
          <View key={rowIndex} style={styles.row}>
            {rowKeys.map((key) => {
              const selected = key === value;
              const { base, fill, edge, on } = trackColors(theme.colors, key);
              return (
                <Pressable
                  key={key}
                  testID={`track-color-${key}`}
                  accessibilityRole="radio"
                  accessibilityLabel={t(NAMES[key])}
                  accessibilityState={{ checked: selected }}
                  onPress={() => onChange(key)}
                  style={styles.cell}>
                  <View style={[styles.ring, selected && { borderColor: base, backgroundColor: theme.colors.backgroundElevated }]}>
                    <View style={[styles.disc, { backgroundColor: fill, boxShadow: edgeShadow(edge, theme.edge.card) }]}>
                      {selected ? (
                        <ThemedText variant="small" style={{ color: on, fontWeight: '700' }}>✓</ThemedText>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.preview}>
        <ThemedText variant="caption" color="textTertiary">{t('Looks like this:')}</ThemedText>
        <TrackTag name={trackName.trim() || t('Track')} color={value} testID="track-color-preview" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  grid: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  cell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ring: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
