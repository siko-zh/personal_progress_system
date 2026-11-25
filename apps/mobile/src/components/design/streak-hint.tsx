import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { countOf, t, useTranslation } from '@/lib/i18n';
import { FlameIcon } from './streak-icons';

export type StreakHintProps = {
  trackName: string;
  daysLeft: number;
  needed: number;
  hasFreeze: boolean;
  /** False when the weekly norm can no longer be met with work this week (freeze covers it). */
  canSaveWithWork?: boolean;
  /** Number of additional tracks whose weekly norm is also at risk (0 for single-track hint). */
  moreCount?: number;
  onFindTime?: () => void;
  onViewAll?: () => void;
  testID?: string;
};

/**
 * One quiet line on Today under «Plan for today» when a track's weekly norm is at risk
 * (spec §5.4.1 п. 8). No fill, no border, no red.
 */
export function StreakHint({
  trackName,
  daysLeft,
  needed,
  hasFreeze,
  canSaveWithWork = true,
  moreCount = 0,
  onFindTime,
  onViewAll,
  testID = 'today-streak-hint',
}: StreakHintProps) {
  'use no memo'; // Copy follows the current language.
  useTranslation();

  if (moreCount > 0) {
    return (
      <View style={styles.row} testID={testID}>
        <FlameIcon size={16} />
        <ThemedText variant="small" color="textSecondary" style={styles.text} numberOfLines={2}>
          <ThemedText variant="small" color="textPrimary" style={styles.trackName}>
            {trackName}
          </ThemedText>
          {` ${t('and {{0}} more: weekly norm at risk', countOf(moreCount, 'track'))}`}
        </ThemedText>
        {onViewAll ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('View')}
            hitSlop={8}
            onPress={onViewAll}
            testID={`${testID}-action`}>
            <ThemedText variant="small" color="accentPrimary" style={styles.link}>
              {t('View')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const isLastDay = daysLeft <= 1;
  const suppressFindTime = hasFreeze && (isLastDay || !canSaveWithWork);

  let body: string;
  if (hasFreeze && !canSaveWithWork) {
    body = t('a freeze will keep the streak this week');
  } else if (isLastDay && hasFreeze) {
    body = t('today is the last chance this week · a freeze will keep the streak');
  } else if (isLastDay) {
    body = t('today is the last chance this week');
  } else if (hasFreeze) {
    body = t(
      '{{0}} left, {{1}} more needed · a freeze will keep the streak',
      countOf(daysLeft, 'day'),
      countOf(needed, 'time'),
    );
  } else {
    body = t('{{0}} left, {{1}} more needed', countOf(daysLeft, 'day'), countOf(needed, 'time'));
  }

  return (
    <View style={styles.row} testID={testID}>
      <FlameIcon size={16} />
      <ThemedText variant="small" color="textSecondary" style={styles.text} numberOfLines={2}>
        <ThemedText variant="small" color="textPrimary" style={styles.trackName}>
          {`${trackName}:`}
        </ThemedText>
        {` ${body}`}
      </ThemedText>
      {!suppressFindTime && onFindTime ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Find time')}
          hitSlop={8}
          onPress={onFindTime}
          testID={`${testID}-action`}>
          <ThemedText variant="small" color="accentPrimary" style={styles.link}>
            {t('Find time')}
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  text: { flex: 1, minWidth: 0 },
  trackName: { fontWeight: '600' },
  link: { fontWeight: '600' },
});
