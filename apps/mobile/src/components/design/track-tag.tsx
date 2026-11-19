import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import type { TrackColorKey } from '@/local-data/track-colors';
import { trackColors } from '@/theme/track-color';

export type TrackTagProps = {
  name: string;
  color: TrackColorKey;
  variant?: 'default' | 'dot' | 'onAccent';
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** The track's name in its colour, wherever work belongs to a track. The name is always shown. */
export function TrackTag({ name, color, variant = 'default', testID, style }: TrackTagProps) {
  const theme = useTheme();
  const { base, tint } = trackColors(theme.colors, color);
  const onAccent = variant === 'onAccent';
  return (
    <View
      testID={testID}
      style={[
        styles.tag,
        {
          backgroundColor: onAccent ? 'transparent' : tint,
          borderColor: theme.colors.accentContrastMuted,
          borderWidth: onAccent ? StyleSheet.hairlineWidth : 0,
          borderRadius: theme.radius.full,
        },
        style,
      ]}>
      {variant === 'dot' ? <View style={[styles.dot, { backgroundColor: base }]} /> : null}
      <ThemedText
        variant="caption"
        numberOfLines={1}
        style={[styles.name, { color: onAccent ? theme.colors.accentContrast : base }]}>
        {name}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: '100%',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  name: { fontWeight: '600', flexShrink: 1 },
});
