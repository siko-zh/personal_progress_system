import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cardSurface } from '@/components/ui/tactile';
import { formatLocalDate, isoWeekdayShort } from '@/lib/date';
import { countOf, currentLocaleTag, plural, t, useTranslation } from '@/lib/i18n';
import type { TrackStreak } from '@/local-data/progress/track-streak';
import type { TrackColorKey } from '@/local-data/track-colors';
import { trackColors } from '@/theme/track-color';
import { CountUp } from './count-up';
import { FlameIcon, SnowflakeIcon } from './streak-icons';

export type StreakPanelProps = {
  streak: TrackStreak;
  color: TrackColorKey;
  /** Called when the user taps «Turn on» on a track whose streak is off. */
  onEnable?: () => void;
  testID?: string;
};

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function formatStartedDate(isoDate: string): string {
  const formatted = formatLocalDate(isoDate, { month: 'short' });
  return currentLocaleTag() === 'ru-RU' ? formatted.toLowerCase() : formatted;
}

/** The flame grows 5% and back every 1.6 s; still under Reduced Motion. */
function BreathingFlame({ testID }: { testID: string }) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reducedMotion) return;
    scale.set(
      withRepeat(
        withTiming(1.05, { duration: 800, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
        undefined,
        ReduceMotion.System,
      ),
    );
    return () => {
      cancelAnimation(scale);
      scale.set(1);
    };
  }, [reducedMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View style={style}>
      <FlameIcon size={44} testID={testID} />
    </Animated.View>
  );
}

/** Full streak block on a track page: count, record, freezes, weekly norm, Mon–Sun strip, last 8 weeks (PP2). */
export function StreakPanel({
  streak,
  color,
  onEnable,
  testID = 'streak-panel',
}: StreakPanelProps) {
  'use no memo'; // Copy follows the current language.
  useTranslation();
  const theme = useTheme();
  const track = trackColors(theme.colors, color);
  const [showRules, setShowRules] = useState(false);

  const surface = cardSurface(theme);

  if (!streak.enabled || !streak.currentWeek) {
    return (
      <View style={[styles.offCard, surface]} testID={testID}>
        <ThemedText variant="small" color="textSecondary" style={styles.flexOne}>
          {t('Streak is off')}
        </ThemedText>
        {onEnable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Turn on')}
            hitSlop={10}
            onPress={onEnable}
            testID={`${testID}-enable`}>
            <ThemedText variant="small" color="accentPrimary" style={styles.link}>
              {t('Turn on')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const week = streak.currentWeek;
  const pips = Array.from({ length: week.targetDays }, (_, index) => index < week.doneDays);
  const freezeSlots = Array.from({ length: streak.maxFreezes }, (_, index) => index < streak.freezesHeld);
  const frozenCount = streak.recentWeeks.filter((item) => item.status === 'frozen').length;
  const recordLine =
    streak.streakDays > 0 && streak.startedOn
      ? t('Record {{0}} · since {{1}}', countOf(streak.recordDays, 'day'), formatStartedDate(streak.startedOn))
      : streak.recordDays > 0
        ? t('Record {{0}}', countOf(streak.recordDays, 'day'))
        : null;

  const weekHelp =
    week.remainingNeeded === 0
      ? t('Weekly norm met. Anything further is up to you.')
      : week.daysLeft === 1
        ? t(
            '1 day left, {{0}} more needed. You choose your rest days.',
            countOf(week.remainingNeeded, 'time'),
          )
        : t(
            '{{0}} left, {{1}} more needed. You choose your rest days.',
            countOf(week.daysLeft, 'day'),
            countOf(week.remainingNeeded, 'time'),
          );

  const freezeHelp =
    streak.freezesHeld >= streak.maxFreezes
      ? t('Maximum freezes held — 2.')
      : t(
          'Next freeze after {{0}} with norm in a row.',
          countOf(streak.weeksUntilNextFreeze, 'weekGenitive'),
        );

  return (
    <View style={styles.wrapper} testID={testID}>
      <View style={styles.sectionBar}>
        <ThemedText variant="section">{t('Streak')}</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showRules }}
          hitSlop={8}
          onPress={() => setShowRules((open) => !open)}
          testID={`${testID}-rules-toggle`}>
          <ThemedText variant="small" color="accentPrimary" style={styles.link}>
            {t('How it works')}
          </ThemedText>
        </Pressable>
      </View>

      {showRules ? (
        <View style={[styles.rulesBox, { backgroundColor: theme.colors.backgroundSecondary, borderRadius: theme.radius.md }]}>
          <ThemedText variant="caption" color="textSecondary">
            {t(
              'A calendar week (Mon–Sun) passes once you log work on at least your target number of days. Four met weeks in a row earn a freeze (max 2), spent automatically if a week falls short.',
            )}
          </ThemedText>
        </View>
      ) : null}

      <View style={[styles.card, surface]}>
        <View style={styles.head}>
          <View style={styles.countCol}>
            {streak.streakDays > 0 ? (
              <View style={styles.countRow}>
                <BreathingFlame testID={`${testID}-flame`} />
                <CountUp
                  value={streak.streakDays}
                  from={1}
                  format={String}
                  variant="score"
                  style={[styles.count, styles.tabular]}
                  testID={`${testID}-days`}
                />
                <ThemedText variant="section" style={styles.daysLabel}>
                  {t('{{0}} in a row', plural(streak.streakDays, 'day'))}
                </ThemedText>
              </View>
            ) : (
              <ThemedText variant="body" testID={`${testID}-restart`}>
                {t('A new streak will start on your first day of work')}
              </ThemedText>
            )}
            {recordLine ? (
              <ThemedText variant="caption" color="textSecondary" testID={`${testID}-record`}>
                {recordLine}
              </ThemedText>
            ) : null}
          </View>

          <View style={styles.freezesCol} testID={`${testID}-freezes`}>
            <View style={styles.freezeSlots}>
              {freezeSlots.map((held, index) => (
                <View
                  key={index}
                  style={[
                    styles.freezeSlot,
                    held
                      ? {
                          backgroundColor: theme.colors.streakFreezeTint,
                          borderColor: theme.colors.streakFreezeEdge,
                          borderWidth: 1,
                        }
                      : {
                          borderColor: theme.colors.progressTrack,
                          borderWidth: 1.5,
                        },
                  ]}>
                  {held ? <SnowflakeIcon size={16} /> : null}
                </View>
              ))}
            </View>
            <ThemedText variant="caption" color="streakFreezeText" style={styles.semibold}>
              {t('Freezes {{0}} of {{1}}', streak.freezesHeld, streak.maxFreezes)}
            </ThemedText>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} />

        <View style={styles.normRow}>
          <ThemedText variant="small" color="textSecondary" style={styles.semibold}>
            {t('Weekly norm')}
          </ThemedText>
          <View style={styles.normValueWrap}>
            <ThemedText variant="section" style={styles.tabular} testID={`${testID}-norm-value`}>
              {streak.isFirstWeek
                ? `${t('{{0}} of {{1}}', week.doneDays, week.targetDays)} · ${t('first week')}`
                : t('{{0}} of {{1}}', week.doneDays, week.targetDays)}
            </ThemedText>
            <View style={styles.pips} accessible={false}>
              {pips.map((filled, index) => (
                <View
                  key={index}
                  style={[
                    styles.pip,
                    {
                      backgroundColor: filled ? track.fill : theme.colors.progressTrack,
                      borderRadius: theme.radius.xs,
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.weekStrip} testID={`${testID}-week-strip`}>
          {week.days.map((day, index) => {
            const label = capitalize(isoWeekdayShort(day.dayOfWeek));
            const cellStyle =
              day.state === 'done'
                ? { backgroundColor: track.fill }
                : day.state === 'rest'
                  ? { backgroundColor: theme.colors.backgroundSecondary }
                  : day.state === 'today'
                    ? { borderWidth: 2, borderColor: theme.colors.accentPrimary }
                    : { borderWidth: 1.5, borderColor: theme.colors.progressTrack };
            return (
              <View key={day.date} style={styles.dayCol}>
                <Animated.View
                  entering={
                    day.state === 'done'
                      ? ZoomIn.delay(index * 90).springify().reduceMotion(ReduceMotion.System)
                      : undefined
                  }
                  testID={`${testID}-day-${day.dayOfWeek}`}
                  style={[
                    styles.dayCell,
                    { maxWidth: theme.size.streakDay, borderRadius: theme.radius.full },
                    cellStyle,
                  ]}>
                  {day.state === 'done' ? (
                    <ThemedText variant="small" style={[styles.checkMark, { color: track.on }]}>
                      ✓
                    </ThemedText>
                  ) : null}
                </Animated.View>
                <ThemedText
                  variant="micro"
                  color={day.isToday ? 'accentPrimary' : 'textTertiary'}
                  style={styles.semibold}>
                  {label}
                </ThemedText>
              </View>
            );
          })}
        </View>

        <ThemedText variant="caption" color="textSecondary" testID={`${testID}-week-help`}>
          {weekHelp}
        </ThemedText>

        <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} />

        <View style={styles.normRow}>
          <ThemedText variant="small" color="textSecondary" style={styles.semibold}>
            {t('Recent weeks')}
          </ThemedText>
          <ThemedText variant="caption" color="textTertiary">
            {t('8 weeks')}
          </ThemedText>
        </View>

        <View style={styles.recentWeeks} testID={`${testID}-recent-weeks`}>
          {streak.recentWeeks.map((item) => {
            if (item.status === 'met') {
              return (
                <View
                  key={item.weekStart}
                  style={[styles.weekCell, { backgroundColor: track.tint, borderRadius: theme.radius.sm }]}>
                  <ThemedText variant="caption" style={[styles.weekCellText, { color: track.base }]}>
                    ✓
                  </ThemedText>
                </View>
              );
            }
            if (item.status === 'frozen') {
              return (
                <View
                  key={item.weekStart}
                  style={[
                    styles.weekCell,
                    {
                      backgroundColor: theme.colors.streakFreezeTint,
                      borderColor: theme.colors.streakFreezeEdge,
                      borderWidth: 1,
                      borderRadius: theme.radius.sm,
                    },
                  ]}>
                  <SnowflakeIcon size={14} strokeWidth={2.2} />
                </View>
              );
            }
            if (item.status === 'current') {
              return (
                <View
                  key={item.weekStart}
                  style={[
                    styles.weekCell,
                    {
                      borderColor: track.base,
                      borderWidth: 1.5,
                      borderRadius: theme.radius.sm,
                    },
                  ]}>
                  <ThemedText variant="micro" style={[styles.weekCellText, styles.tabular, { color: track.base }]}>
                    {item.doneDays}/{item.targetDays ?? 0}
                  </ThemedText>
                </View>
              );
            }
            return (
              <View
                key={item.weekStart}
                style={[
                  styles.weekCell,
                  {
                    borderColor: theme.colors.separator,
                    borderWidth: 1,
                    borderRadius: theme.radius.sm,
                  },
                ]}
              />
            );
          })}
        </View>

        <ThemedText variant="caption" color="textSecondary" testID={`${testID}-freeze-help`}>
          {frozenCount > 0 ? `${t('Saved by freeze: {{0}}.', frozenCount)} ${freezeHelp}` : freezeHelp}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  sectionBar: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  rulesBox: { paddingVertical: 10, paddingHorizontal: 12 },
  card: { paddingVertical: 14, paddingHorizontal: 16, gap: 14 },
  offCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  flexOne: { flex: 1 },
  link: { fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  countCol: { flex: 1, minWidth: 0, gap: 2 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  daysLabel: { fontWeight: '600' },
  count: { fontSize: 44, lineHeight: 50 },
  freezesCol: { alignItems: 'flex-end', gap: 4 },
  freezeSlots: { flexDirection: 'row', gap: 6 },
  freezeSlot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth },
  normRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  normValueWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pips: { flexDirection: 'row', gap: 3 },
  pip: { width: 14, height: 6 },
  weekStrip: { flexDirection: 'row', gap: 4 },
  dayCol: { flex: 1, alignItems: 'center', gap: 4 },
  dayCell: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  checkMark: { fontWeight: '700', lineHeight: 16 },
  recentWeeks: { flexDirection: 'row', gap: 4 },
  weekCell: { flex: 1, height: 24, alignItems: 'center', justifyContent: 'center' },
  weekCellText: { fontWeight: '700' },
  semibold: { fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
});
