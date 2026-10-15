import { StyleSheet, View } from 'react-native';

import { ProgressRail } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { currentLocaleTag, t, useTranslation } from '@/lib/i18n';
import { MOMENTUM_ALGORITHM, type MomentumBreakdown } from '@/local-data/progress/momentum';

/** Minutes of extra focus the hint compares against a step in a new track. */
const NEXT_FOCUS_MINUTES = 30;

/** «12,5»: one decimal at most, so the parts visibly add up to the rounded total. */
function points(value: number): string {
  return value.toLocaleString(currentLocaleTag(), { maximumFractionDigits: 1 });
}

/**
 * The single next step that would raise today's Momentum most, from the
 * momentum-spec weights: being active at all, a step in an untouched track,
 * or more focus time.
 */
export function momentumHint(breakdown: MomentumBreakdown): string {
  const algorithm = MOMENTUM_ALGORITHM;
  if (!breakdown.activeToday) {
    return t('Any completed action today brings back track coverage and the return bonus.');
  }
  const remainingMinutes = Math.max(0, algorithm.workCapMinutes - breakdown.workMinutes);
  const focusGain =
    (algorithm.workWeight * Math.min(NEXT_FOCUS_MINUTES, remainingMinutes)) / algorithm.workCapMinutes;
  const untouched = breakdown.activeGoals - breakdown.goalsTouchedLast7;
  const trackGain =
    untouched > 0
      ? algorithm.goalWeight *
          Math.min(1, (breakdown.goalsTouchedLast7 + 1) / breakdown.activeGoals) -
        breakdown.goalScore
      : 0;
  if (focusGain <= 0 && trackGain <= 0) {
    return t('Today is at full pace. Coming back tomorrow keeps it.');
  }
  return trackGain >= focusGain
    ? t('A step in a track you have not touched this week adds about {{0}}.', points(trackGain))
    : t('Another 30 minutes of focus adds about {{0}}.', points(focusGain));
}

function ComponentRow({
  label,
  score,
  weight,
  detail,
  testID,
}: {
  label: string;
  score: number;
  weight: number;
  detail: string;
  testID: string;
}) {
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.rowHeader}>
        <ThemedText variant="small">{label}</ThemedText>
        <ThemedText variant="small" color="textSecondary">
          {points(score)} / {weight}
        </ThemedText>
      </View>
      <ProgressRail ratio={weight > 0 ? score / weight : 0} height={6} />
      <ThemedText variant="caption" color="textTertiary">{detail}</ThemedText>
    </View>
  );
}

/** "What Momentum is made of": the four momentum-spec components and the next best step. */
export function MomentumBreakdownView({ breakdown }: { breakdown: MomentumBreakdown }) {
  "use no memo"; // Copy and numbers follow the current locale.
  useTranslation();
  const algorithm = MOMENTUM_ALGORITHM;
  const actedToday = breakdown.activeToday;

  return (
    <View style={styles.list} testID="momentum-breakdown">
      <ComponentRow
        label={t('Focused work')}
        score={breakdown.workScore}
        weight={algorithm.workWeight}
        detail={t('{{0}} min today · the full share at {{1}} min', breakdown.workMinutes, algorithm.workCapMinutes)}
        testID="momentum-breakdown-work"
      />
      <ComponentRow
        label={t('Tracks this week')}
        score={breakdown.goalScore}
        weight={algorithm.goalWeight}
        detail={
          breakdown.activeGoals === 0
            ? t('Create a track to count its coverage')
            : !actedToday
              ? t('Counts on days you act')
              : t('{{0}} of {{1}} tracks touched in 7 days', breakdown.goalsTouchedLast7, breakdown.activeGoals)
        }
        testID="momentum-breakdown-tracks"
      />
      <ComponentRow
        label={t('Consistency')}
        score={breakdown.consistencyScore}
        weight={algorithm.consistencyWeight}
        detail={t('{{0}} of 7 days with actions', breakdown.activeDaysLast7)}
        testID="momentum-breakdown-consistency"
      />
      <ComponentRow
        label={t('Return')}
        score={breakdown.recoveryScore}
        weight={algorithm.recoveryWeight}
        detail={
          !actedToday
            ? t('Counts on days you act')
            : breakdown.inactiveStreakBefore === 0
              ? t('No missed days right before today')
              : t('Back after a pause: −{{0}} per missed day', algorithm.recoveryPenaltyPerDay)
        }
        testID="momentum-breakdown-return"
      />
      <ThemedText variant="small" color="accentPrimary" testID="momentum-hint">
        {momentumHint(breakdown)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { gap: 4 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
