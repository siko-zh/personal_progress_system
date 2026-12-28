import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import type { TrackColorKey } from '@/local-data/track-colors';
import { edgeShadow } from '@/theme/spacing';
import { TrackTag } from './track-tag';

export type NowCardProps = {
  /** Top line: «Сейчас · до 19:45», «Через 25 мин», «Восстановление». */
  eyebrow: string;
  title: string;
  meta?: string | null;
  track?: { name: string; color: TrackColorKey } | null;
  /** Opens the track the action builds; shown as a link line under the meta. */
  contribution?: string | null;
  onContributionPress?: () => void;
  /** Start time for the plan grid's left column; omit outside the plan. */
  time?: string;
  /** The one full-width primary button. */
  action: { title: string; onPress: () => void; testID?: string; loading?: boolean; play?: boolean };
  /** A quiet text link under the button. */
  secondaryAction?: { title: string; onPress: () => void; testID?: string };
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** The next step of the day: the only filled accent surface on Today. */
export function NowCard({
  eyebrow,
  title,
  meta,
  track,
  contribution,
  onContributionPress,
  time,
  action,
  secondaryAction,
  testID,
  style,
}: NowCardProps) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={[styles.grid, style]}>
      {time ? (
        <View style={[styles.timeCol, { width: theme.size.planTimeCol }]}>
          <ThemedText variant="small" color="accentPrimary" style={styles.time}>{time}</ThemedText>
        </View>
      ) : null}
      <View
        testID={testID}
        style={[
          styles.card,
          {
            backgroundColor: colors.accentHeroSurface,
            borderRadius: theme.radius.lg,
            boxShadow: edgeShadow(colors.accentHeroEdge, 6),
          },
        ]}>
        <View style={styles.topLine}>
          <ThemedText variant="caption" color="accentHeroText" style={styles.eyebrow} numberOfLines={1}>
            {eyebrow}
          </ThemedText>
          {track ? <TrackTag name={track.name} color={track.color} variant="onAccent" /> : null}
        </View>
        <ThemedText variant="headline" color="accentHeroText" numberOfLines={3}>{title}</ThemedText>
        {meta ? <ThemedText variant="small" color="accentHeroMuted">{meta}</ThemedText> : null}
        {contribution ? (
          <Pressable
            disabled={!onContributionPress}
            onPress={onContributionPress}
            accessibilityRole={onContributionPress ? 'link' : undefined}
            testID={testID ? `${testID}-contribution` : undefined}>
            <ThemedText variant="small" color="accentHeroText" numberOfLines={2}>
              {contribution.replace(/^→\s*/, '→ ')}
            </ThemedText>
          </Pressable>
        ) : null}
        <Button
          title={action.title}
          size="md"
          fullWidth
          loading={action.loading}
          onPress={action.onPress}
          testID={action.testID}
          icon={action.play ? <Ionicons name="play" size={14} color={colors.accentCtaText} /> : undefined}
          style={styles.button}
        />
        {secondaryAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={secondaryAction.title}
            hitSlop={8}
            onPress={secondaryAction.onPress}
            testID={secondaryAction.testID}
            style={styles.secondary}>
            <ThemedText variant="small" color="accentHeroText" style={styles.secondaryText}>
              {secondaryAction.title}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Existing name of the card; callers and tests keep importing it. */
export const CurrentActionCard = NowCard;
export type CurrentActionCardProps = NowCardProps;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginVertical: 6 },
  timeCol: { paddingTop: 14 },
  time: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  card: { flex: 1, padding: 14, gap: 6 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontWeight: '600', flexShrink: 1 },
  button: { marginTop: 8 },
  secondary: { alignSelf: 'center', paddingVertical: 4 },
  secondaryText: { fontWeight: '600' },
});
