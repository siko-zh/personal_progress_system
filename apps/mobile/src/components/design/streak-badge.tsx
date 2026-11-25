import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { countOf, t, useTranslation } from '@/lib/i18n';
import type { TrackStreak } from '@/local-data/progress/track-streak';
import { FlameIcon, SnowflakeIcon } from './streak-icons';

export type StreakBadgeProps = {
  streak: TrackStreak | undefined;
  /** When true, tracks without a norm show a quiet «no streak» label (Progress cards). */
  showQuietOff?: boolean;
  testID?: string;
};

/** One-line track streak summary: SVG flame + days, and SVG snowflake + held freezes when > 0. */
export function StreakBadge({ streak, showQuietOff = false, testID }: StreakBadgeProps) {
  'use no memo'; // Copy follows the current language.
  useTranslation();

  if (!streak || !streak.enabled) {
    if (!showQuietOff) return null;
    return (
      <ThemedText variant="caption" color="textSecondary" style={styles.quiet} testID={testID}>
        {t('no streak')}
      </ThemedText>
    );
  }

  // Spec §5.4.1 п. 8: never show «0 days» or red after a streak ends or before it starts.
  if (streak.streakDays <= 0) {
    return null;
  }

  const daysText = countOf(streak.streakDays, 'day');
  const accessible =
    streak.freezesHeld > 0
      ? t('Streak {{0}}, {{1}}', daysText, countOf(streak.freezesHeld, 'freeze'))
      : t('Streak {{0}}', daysText);

  return (
    <View
      accessible
      accessibilityLabel={accessible}
      style={styles.row}
      testID={testID}>
      <View style={styles.item}>
        <FlameIcon size={16} />
        <ThemedText variant="small" color="textPrimary" style={styles.count}>
          {daysText}
        </ThemedText>
      </View>
      {streak.freezesHeld > 0 ? (
        <View style={styles.item}>
          <SnowflakeIcon size={16} />
          <ThemedText variant="small" color="streakFreezeText" style={styles.count}>
            {streak.freezesHeld}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  quiet: { fontWeight: '500' },
});
