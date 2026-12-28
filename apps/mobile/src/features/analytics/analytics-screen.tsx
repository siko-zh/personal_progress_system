import { t, useTranslation, enumLabel, systemMessage, errorMessage, currentLocaleTag, plural, countOf, formatMinutes } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { SectionHeader, StreakBadge } from '@/components/design';
import { CountUp } from '@/components/design/count-up';
import { useGrowStyle } from '@/components/design/motion';
import { ThemedText } from '@/components/themed-text';
import { cardSurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { trackColors } from '@/theme/track-color';
import { formatDateRange, isoWeekdayShort, weekdayName } from '@/lib/date';
import { daysBetween, isoDayOfWeek } from '@/local-data/time';
import { useGoals, useTrackStreaks } from '@/features/goals/use-goals';
import type { WeeklyTrackDto } from './types';
import { usePatterns, useSkipReasons, useWeeklyReport, useAllAreas } from './use-analytics';

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function formatCondition(
  condition: string,
  areaTitles: Map<string, string>,
  trackTitles: Map<string, string>,
): string {
  if (condition.startsWith('weekday_')) return currentLocaleTag() === 'ru-RU' ? t(capitalize(condition.slice(8))) : `${capitalize(condition.slice(8))}s`;
  if (condition.startsWith('daypart_')) return enumLabel(condition.slice(8).toLowerCase());
  if (condition.startsWith('track_')) {
    const title = trackTitles.get(condition.slice(6));
    return title ? t("“{{0}}” sessions", title) : t("Sessions in one track");
  }
  if (condition.startsWith('area_')) {
    const title = areaTitles.get(condition.slice(5));
    return title ? t("“{{0}}” sessions", title) : t("Sessions in one area");
  }
  return condition.replace(/_/g, ' ');
}

function formatComparison(comparison: string): string {
  return enumLabel(comparison, comparison.replace(/_/g, ' '));
}

/** When a track was last worked on, as a plain fact (spec §1.4: no pressure). */
function lastWorkLine(track: WeeklyTrackDto, today: string, historyDays: number): string {
  if (!track.lastWorkDate) {
    return daysBetween(track.createdOn, today) < historyDays
      ? t('No work on it yet')
      : t('No recorded work in the last {{0}}', countOf(historyDays, 'day'));
  }
  const days = daysBetween(track.lastWorkDate, today);
  if (days <= 0) return t('Last worked today');
  if (days === 1) return t('Last worked yesterday');
  return t('Last worked {{0}} ago', countOf(days, 'day'));
}

const BAR_HEIGHT = 64;
const BAR_GAP = 3;
const BAR_MIN = 4;

function DayBarStack({ delayMs, children }: { delayMs: number; children: ReactNode }) {
  const grow = useGrowStyle('y', delayMs);
  return <Animated.View style={[styles.dayBarStack, grow]}>{children}</Animated.View>;
}

function TrackBar({ ratio, color }: { ratio: number; color: string }) {
  const theme = useTheme();
  const grow = useGrowStyle('x');
  return (
    <View style={[styles.trackRail, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
      <Animated.View style={[styles.trackRailFill, { width: `${ratio}%`, backgroundColor: color, borderRadius: theme.radius.full }, grow]} />
    </View>
  );
}

export function AnalyticsScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const compactOutput = width < 360;
  const [weekOffset, setWeekOffset] = useState(0);
  const weekly = useWeeklyReport(weekOffset);
  const patterns = usePatterns();
  const skipReasons = useSkipReasons();
  const areas = useAllAreas();
  const goals = useGoals();
  const streaks = useTrackStreaks();

  if (weekly.isPending || patterns.isPending || skipReasons.isPending) {
    return <Screen><LoadingSkeleton /></Screen>;
  }

  const error = weekly.error ?? patterns.error ?? skipReasons.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? errorMessage(error) : t("Request failed")}
          onRetry={() => {
            void weekly.refetch();
            void patterns.refetch();
            void skipReasons.refetch();
          }}
        />
      </Screen>
    );
  }

  const report = weekly.data;
  if (!report) return <Screen><LoadingSkeleton /></Screen>;

  const patternList = patterns.data ?? [];
  const skipList = skipReasons.data ?? [];
  const areaTitles = new Map((areas.data ?? []).map((area) => [area.id, area.title]));
  const trackTitles = new Map((goals.data ?? []).map((goal) => [goal.id, goal.title]));
  const hasWeeklyOutput = report.totals.workMinutes > 0
    || report.totals.tasksCompleted > 0
    || report.totals.habitsLogged > 0
    || report.rhythm.scheduledBlocks > 0
    || report.realResults.length > 0;
  const learning = weekOffset === 0 && !hasWeeklyOutput && patternList.length === 0 && skipList.length === 0;
  const hasInsightEvidence = report.baseline.activeDays >= 10;
  const workDeltaMinutes = report.previousTotals.workMinutes > 0
    ? report.totals.workMinutes - report.previousTotals.workMinutes
    : null;
  const maxDayMinutes = Math.max(1, ...report.dailyTrackMinutes.map((day) => day.totalMinutes));
  const totalTrackBarBase = Math.max(1, report.totals.workMinutes);
  const upcomingBlocks = Math.max(
    0,
    report.rhythm.scheduledBlocks - report.rhythm.completedBlocks - report.rhythm.missedBlocks,
  );
  const subtitle = weekOffset === 0
    ? `${formatDateRange(report.from, report.to)} · ${t("current week")}`
    : formatDateRange(report.from, report.to);
  const observedEvidence = Math.min(10, report.baseline.activeDays);

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <ThemedText variant="title">{t("Statistics")}</ThemedText>
            <ThemedText variant="small" color="textSecondary" numberOfLines={1}>{subtitle}</ThemedText>
          </View>
          <View style={styles.weekNav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Previous week")}
              hitSlop={4}
              onPress={() => setWeekOffset((offset) => offset - 1)}
              style={({ pressed }) => [
                styles.navBtn,
                {
                  backgroundColor: theme.colors.backgroundElevated,
                  borderColor: theme.colors.separator,
                  borderRadius: theme.radius.full,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
              testID="stats-prev-week">
              <Ionicons name="chevron-back" size={16} color={theme.colors.textSecondary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Next week")}
              accessibilityState={{ disabled: weekOffset >= 0 }}
              disabled={weekOffset >= 0}
              hitSlop={4}
              onPress={() => setWeekOffset((offset) => Math.min(0, offset + 1))}
              style={({ pressed }) => [
                styles.navBtn,
                {
                  backgroundColor: theme.colors.backgroundElevated,
                  borderColor: theme.colors.separator,
                  borderRadius: theme.radius.full,
                  opacity: weekOffset >= 0 ? 0.35 : pressed ? 0.72 : 1,
                },
              ]}
              testID="stats-next-week">
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {learning ? (
          <View style={styles.learning}>
            <View style={styles.dormantSignal}>
              {[0.28, 0.46, 0.34, 0.62, 0.42, 0.76, 0.54].map((height, index) => (
                <View
                  key={index}
                  style={[
                    styles.signalBar,
                    {
                      height: Math.round(height * 72),
                      backgroundColor: theme.colors.progressTrack,
                      borderRadius: theme.radius.full,
                    },
                  ]}
                />
              ))}
            </View>
            <ThemedText variant="title">{t("Patterns need lived evidence.")}</ThemedText>
            <ThemedText variant="body" color="textSecondary">{t("Focused sessions, completed habits and skips will reveal your working rhythm here.")}</ThemedText>
            <View style={styles.learningRows}>
              {["Strongest days", "Productive hours", "Common friction"].map((key) => (
                <View key={key} style={[styles.learningRow, { borderBottomColor: theme.colors.separator }]}>
                  <ThemedText variant="body">{t(key)}</ThemedText>
                  <ThemedText variant="caption" color="textTertiary">{t("waiting for evidence")}</ThemedText>
                </View>
              ))}
            </View>
            <Button title={t("Go to Today")} onPress={() => router.push('/')} fullWidth />
          </View>
        ) : (
          <>
            <View style={[styles.card, cardSurface(theme)]} testID="stats-week-hero">
              <View style={styles.heroHead}>
                <ThemedText variant="caption" color="textSecondary" style={styles.semibold}>
                  {t("Focused this week")}
                </ThemedText>
                <CountUp
                  variant="metric"
                  value={report.totals.workMinutes}
                  format={formatMinutes}
                />
                {workDeltaMinutes !== null && workDeltaMinutes !== 0 ? (
                  <ThemedText variant="caption" color="textSecondary" testID="stats-week-delta">
                    <ThemedText
                      variant="caption"
                      color={workDeltaMinutes > 0 ? 'statusSuccess' : 'textSecondary'}
                      style={styles.semibold}>
                      {workDeltaMinutes > 0 ? '+' : '−'}{formatMinutes(Math.abs(workDeltaMinutes))}
                    </ThemedText>
                    {` ${t("vs last week")}`}
                  </ThemedText>
                ) : null}
              </View>

              <View key={report.from} style={styles.weekBars} testID="stats-daily-bars" accessible={false}>
                {report.dailyTrackMinutes.map((day, dayIndex) => {
                  const isToday = day.date === report.today;
                  const weekday = capitalize(isoWeekdayShort(isoDayOfWeek(day.date)));
                  return (
                    <View key={day.date} style={styles.dayBarCol}>
                      <DayBarStack delayMs={dayIndex * 50}>
                        {day.totalMinutes === 0 ? (
                          <View style={[styles.dayBarEmpty, { backgroundColor: theme.colors.progressTrack }]} />
                        ) : (
                          // Flex shares the day's height, so the gaps never push the top segment out.
                          <View
                            style={{
                              gap: BAR_GAP,
                              height: Math.max(
                                day.segments.length * (BAR_MIN + BAR_GAP) - BAR_GAP,
                                Math.round((day.totalMinutes / maxDayMinutes) * BAR_HEIGHT),
                              ),
                            }}>
                            {day.segments.map((segment, index) => (
                              <View
                                key={`${day.date}-${index}`}
                                testID={`stats-bar-${day.date}-${index}`}
                                style={{
                                  flexGrow: segment.minutes,
                                  flexBasis: 0,
                                  minHeight: BAR_MIN,
                                  borderRadius: 6,
                                  backgroundColor: segment.color
                                    ? trackColors(theme.colors, segment.color).fill
                                    : theme.colors.accentPrimary,
                                }}
                              />
                            ))}
                          </View>
                        )}
                      </DayBarStack>
                      <ThemedText variant="micro" color={isToday ? 'accentPrimary' : 'textTertiary'}>
                        {weekday}
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <SectionHeader title={t("Weekly rhythm")} />
              <View style={[styles.card, cardSurface(theme)]}>
                <View style={styles.rhythmRow}>
                  <ThemedText variant="small" color="textSecondary" style={styles.semibold}>
                    {t("Active days")}
                  </ThemedText>
                  <View style={styles.rhythmActiveRight}>
                    <View style={styles.activeDots} testID="weekly-rhythm-progress" accessible={false}>
                      {report.rhythm.activeDayFlags.map((active, index) => (
                        <View
                          key={index}
                          style={[
                            styles.activeDot,
                            { backgroundColor: active ? theme.colors.accentPrimary : theme.colors.progressTrack },
                          ]}
                        />
                      ))}
                    </View>
                    <ThemedText variant="section" style={styles.tabular}>
                      {t("{{0}} of {{1}}", report.rhythm.activeDays, report.rhythm.periodDays)}
                    </ThemedText>
                  </View>
                </View>

                <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} />

                <View style={styles.blocksSection}>
                  <View style={styles.rhythmRow}>
                    <ThemedText variant="small" color="textSecondary" style={styles.semibold}>
                      {t("Calendar blocks")}
                    </ThemedText>
                    <ThemedText variant="small" color="textTertiary">
                      {t("{{0}} total", report.rhythm.scheduledBlocks)}
                    </ThemedText>
                  </View>
                  {report.rhythm.scheduledBlocks > 0 ? (
                    <View style={styles.blocksBar} accessible={false}>
                      {report.rhythm.completedBlocks > 0 ? (
                        <View style={[styles.blocksSegment, { flex: report.rhythm.completedBlocks, backgroundColor: theme.colors.successFill }]} />
                      ) : null}
                      {report.rhythm.missedBlocks > 0 ? (
                        <View style={[styles.blocksSegment, { flex: report.rhythm.missedBlocks, backgroundColor: theme.colors.textTertiary }]} />
                      ) : null}
                      {upcomingBlocks > 0 ? (
                        <View style={[styles.blocksSegment, { flex: upcomingBlocks, backgroundColor: theme.colors.progressTrack }]} />
                      ) : null}
                    </View>
                  ) : null}
                  <View style={styles.legendRow}>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendSwatch, { backgroundColor: theme.colors.successFill }]} />
                      <ThemedText variant="caption" color="textSecondary">{t("{{0}} done", report.rhythm.completedBlocks)}</ThemedText>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendSwatch, { backgroundColor: theme.colors.textTertiary }]} />
                      <ThemedText variant="caption" color="textSecondary">{t("{{0}} missed", report.rhythm.missedBlocks)}</ThemedText>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendSwatch, { backgroundColor: theme.colors.progressTrack }]} />
                      <ThemedText variant="caption" color="textSecondary">{t("{{0}} upcoming", upcomingBlocks)}</ThemedText>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <SectionHeader title={t("Weekly output")} />
              <View style={styles.outputGrid}>
                {([
                  { color: 'trackTeal', value: report.totals.sessions, label: plural(report.totals.sessions, 'session') },
                  { color: 'trackViolet', value: report.totals.tasksCompleted, label: plural(report.totals.tasksCompleted, 'task') },
                  { color: 'trackAmber', value: report.totals.habitsLogged, label: plural(report.totals.habitsLogged, 'checkIn') },
                  { color: 'trackRose', value: report.totals.results, label: plural(report.totals.results, 'result') },
                ] as const).map((stat, index) => (
                  <View key={index} style={[styles.outputCard, compactOutput && styles.outputCardCompact, cardSurface(theme)]}>
                    <CountUp
                      variant="title"
                      color={stat.color}
                      style={styles.outputNum}
                      value={stat.value}
                      format={String}
                    />
                    <ThemedText variant="caption" color="textSecondary" numberOfLines={1}>
                      {stat.label}
                    </ThemedText>
                  </View>
                ))}
              </View>
              {report.realResults.length > 0 ? (
                <View style={[styles.card, cardSurface(theme)]}>
                  {report.realResults.map((result, index) => (
                    <Fragment key={`${index}-${result}`}>
                      {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                      <View style={styles.tipRow}>
                        <View style={[styles.tipDot, { backgroundColor: theme.colors.accentPrimary }]} />
                        <ThemedText variant="body" style={styles.tipText}>{result}</ThemedText>
                      </View>
                    </Fragment>
                  ))}
                </View>
              ) : null}
            </View>

            {report.byTrack.length > 0 || report.untracked.workMinutes > 0 ? (
              <View style={styles.section} testID="weekly-tracks">
                <SectionHeader title={t("Tracks this week")} meta={formatMinutes(report.totals.workMinutes)} />
                <View style={[styles.card, cardSurface(theme)]}>
                  {report.byTrack.map((track, index) => {
                    const color = trackColors(theme.colors, track.color).fill;
                    const ratio = Math.min(100, Math.round((track.workMinutes / totalTrackBarBase) * 100));
                    const meta = [
                      track.sessions > 0
                        ? countOf(track.sessions, 'session')
                        : track.lastWorkDate
                          ? t('No work on it this week')
                          : null,
                      track.tasksCompleted > 0 ? countOf(track.tasksCompleted, 'task') : null,
                      track.results > 0 ? countOf(track.results, 'result') : null,
                      lastWorkLine(track, report.today, report.trackHistoryDays),
                    ].filter(Boolean).join(' · ');
                    return (
                      <Fragment key={track.goalId}>
                        {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                        <View style={styles.trackRow} testID={`weekly-track-${track.goalId}`}>
                          <View style={styles.trackHeader}>
                            <View style={[styles.trackDot, { backgroundColor: color }]} />
                            <ThemedText variant="body" style={styles.trackName} numberOfLines={1}>{track.title}</ThemedText>
                            <ThemedText variant="section" style={styles.tabular}>
                              {track.workMinutes > 0 ? formatMinutes(track.workMinutes) : '—'}
                            </ThemedText>
                          </View>
                          {track.workMinutes > 0 ? (
                            <TrackBar ratio={ratio} color={color} />
                          ) : null}
                          <View style={styles.trackMetaRow}>
                            <ThemedText variant="caption" color="textSecondary" style={styles.trackMetaText}>
                              {meta}
                            </ThemedText>
                            {weekOffset === 0 ? (
                              <StreakBadge
                                streak={streaks.data?.[track.goalId]}
                                testID={`track-streak-badge-${track.goalId}`}
                              />
                            ) : null}
                          </View>
                        </View>
                      </Fragment>
                    );
                  })}
                  {report.untracked.workMinutes > 0 ? (
                    <>
                      {report.byTrack.length > 0 ? (
                        <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} />
                      ) : null}
                      <View style={styles.trackHeader} testID="weekly-untracked">
                        <View style={[styles.trackDot, { backgroundColor: theme.colors.textTertiary }]} />
                        <ThemedText variant="body" color="textSecondary" style={styles.trackName}>{t('Outside tracks')}</ThemedText>
                        <ThemedText variant="section" color="textSecondary" style={styles.tabular}>
                          {formatMinutes(report.untracked.workMinutes)}
                        </ThemedText>
                      </View>
                    </>
                  ) : null}
                </View>
              </View>
            ) : null}

            {hasInsightEvidence && (report.bestTime || report.bestDay) ? (
              <View style={styles.section}>
                <SectionHeader title={t("Where your rhythm is strongest")} />
                <View style={styles.insightGrid}>
                  {report.bestDay ? (
                    <View style={[styles.insightCard, compactOutput && styles.insightCardCompact, cardSurface(theme)]}>
                      <ThemedText variant="caption" color="textSecondary" style={styles.semibold}>{t("Strongest day")}</ThemedText>
                      {/* «Понедельник» has to fit half of a 320 px screen. */}
                      <ThemedText variant="headline" style={compactOutput && styles.insightDayCompact}>{weekdayName(report.bestDay.date)}</ThemedText>
                      <ThemedText variant="caption" color="textSecondary">
                        {formatMinutes(report.bestDay.workMinutes)} {t("focused")}
                      </ThemedText>
                    </View>
                  ) : null}
                  {report.bestTime ? (
                    <View style={[styles.insightCard, cardSurface(theme)]}>
                      <ThemedText variant="caption" color="textSecondary" style={styles.semibold}>{t("Best working window")}</ThemedText>
                      <ThemedText variant="headline" style={styles.tabular}>
                        {report.bestTime.startTime.slice(0, 5)}–{report.bestTime.endTime.slice(0, 5)}
                      </ThemedText>
                      <ThemedText variant="caption" color="textSecondary">
                        {formatMinutes(report.bestTime.workMinutes)} {t("observed")}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            {hasInsightEvidence && report.recommendations.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader
                  title={t("Suggested next adjustment")}
                  meta={countOf(report.recommendations.length, 'tip')}
                />
                <View style={[styles.card, cardSurface(theme)]}>
                  {report.recommendations.map((tip, index) => (
                    <Fragment key={systemMessage(tip)}>
                      {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                      <View style={styles.tipRow}>
                        <View style={[styles.tipDot, { backgroundColor: theme.colors.accentPrimary }]} />
                        <ThemedText variant="body" style={styles.tipText}>{systemMessage(tip)}</ThemedText>
                      </View>
                    </Fragment>
                  ))}
                </View>
              </View>
            ) : null}

            {!hasInsightEvidence ? (
              <View style={styles.section}>
                <SectionHeader title={t("Early signal")} />
                <View style={[styles.card, cardSurface(theme)]}>
                  <ThemedText variant="body" color="textSecondary">
                    {t("This week is recorded. Strongest days and hours appear after at least 10 active days.")}
                  </ThemedText>
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <SectionHeader title={t("Observed patterns")} />
              <View style={[styles.card, cardSurface(theme)]}>
                {patternList.length === 0 ? (
                  report.baseline.activeDays < 10 ? (
                    <View style={styles.patternPlaceholder}>
                      <View style={styles.rhythmRow}>
                        <ThemedText variant="small" style={styles.medium}>{t("Appear after 10 observations")}</ThemedText>
                        <ThemedText variant="small" color="textTertiary" style={styles.tabular}>
                          {t("{{0}} of {{1}}", observedEvidence, 10)}
                        </ThemedText>
                      </View>
                      <View style={[styles.rail, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
                        <View
                          style={[
                            styles.railFill,
                            {
                              width: `${observedEvidence * 10}%`,
                              backgroundColor: theme.colors.accentPrimary,
                              borderRadius: theme.radius.full,
                            },
                          ]}
                        />
                      </View>
                      <ThemedText variant="caption" color="textSecondary">
                        {t("This will be an observed association, not a proven cause.")}
                      </ThemedText>
                    </View>
                  ) : (
                    <View style={styles.patternPlaceholder}>
                      <ThemedText variant="small" color="textSecondary">
                        {t("No reliable pattern yet. Keep recording sessions to build enough evidence.")}
                      </ThemedText>
                      <ThemedText variant="caption" color="textTertiary">
                        {t("This will be an observed association, not a proven cause.")}
                      </ThemedText>
                    </View>
                  )
                ) : (
                  <>
                    {patternList.map((pattern, index) => (
                      <Fragment key={`${pattern.condition}-${pattern.comparison}`}>
                        {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                        <View style={styles.pattern}>
                          <View style={styles.patternTop}>
                            <ThemedText variant="body" style={styles.semibold}>{formatCondition(pattern.condition, areaTitles, trackTitles)}</ThemedText>
                            <ThemedText variant="section" color="accentPrimary" style={styles.tabular}>
                              {pattern.differencePercent >= 0 ? '+' : ''}{pattern.differencePercent}%
                            </ThemedText>
                          </View>
                          <ThemedText variant="caption" color="textTertiary">
                            {t("OBSERVED · vs")} {formatComparison(pattern.comparison)} · {pattern.observations} {t("observations")}
                          </ThemedText>
                          <ThemedText variant="small" color="textSecondary">
                            {systemMessage(pattern.interpretation)}
                          </ThemedText>
                        </View>
                      </Fragment>
                    ))}
                    {patternList.some((pattern) => pattern.interpretation !== 'observed association') ? (
                      <ThemedText variant="caption" color="textTertiary">
                        {t("Associations appear only after at least 10 observations and do not establish cause.")}
                      </ThemedText>
                    ) : null}
                  </>
                )}
              </View>
            </View>
          </>
        )}

        {!learning && skipList.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title={t("What interrupted the plan")} meta={t("last 90 days")} />
            <View style={[styles.card, cardSurface(theme), styles.skipCard]}>
              {skipList.map((item) => {
                const max = Math.max(...skipList.map((skip) => skip.count));
                return (
                  <View key={item.reason} style={styles.skipRow}>
                    <ThemedText variant="small" style={styles.skipLabel} numberOfLines={2}>
                      {enumLabel(item.reason, item.label)}
                    </ThemedText>
                    <View style={[styles.skipTrack, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
                      <View style={[styles.skipFill, { width: `${Math.round((item.count / max) * 100)}%`, backgroundColor: theme.colors.textTertiary, borderRadius: theme.radius.full }]} />
                    </View>
                    <ThemedText variant="small" style={styles.skipCount}>{item.count}</ThemedText>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 20, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0, gap: 2 },
  weekNav: { flexDirection: 'row', gap: 6 },
  navBtn: { width: 36, height: 36, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 10 },
  card: { paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  divider: { height: StyleSheet.hairlineWidth },
  heroHead: { gap: 2 },
  weekBars: { flexDirection: 'row', gap: 8 },
  dayBarCol: { flex: 1, alignItems: 'center', gap: 4 },
  dayBarStack: { width: '100%', height: BAR_HEIGHT, justifyContent: 'flex-end', overflow: 'hidden' },
  dayBarEmpty: { height: 4, borderRadius: 2 },
  rhythmRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rhythmActiveRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  activeDots: { flexDirection: 'row', gap: 4 },
  activeDot: { width: 10, height: 10, borderRadius: 5 },
  blocksSection: { gap: 8 },
  blocksBar: { flexDirection: 'row', gap: 2, height: 8, borderRadius: 4, overflow: 'hidden' },
  blocksSegment: { height: 8 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  outputGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  outputCard: { flex: 1, minWidth: 0, paddingVertical: 10, paddingHorizontal: 10, gap: 2 },
  outputCardCompact: { flexBasis: '46%' },
  outputNum: { fontSize: 20, lineHeight: 24, fontVariant: ['tabular-nums'] },
  trackRow: { gap: 6 },
  trackHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trackMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  trackMetaText: { flex: 1 },
  trackDot: { width: 10, height: 10, borderRadius: 5 },
  trackName: { flex: 1, fontWeight: '600' },
  trackRail: { height: 10, overflow: 'hidden' },
  trackRailFill: { height: 10 },
  rail: { height: 4, overflow: 'hidden' },
  railFill: { height: 4 },
  insightGrid: { flexDirection: 'row', gap: 8 },
  insightCard: { flex: 1, padding: 12, gap: 2 },
  insightCardCompact: { paddingHorizontal: 10 },
  insightDayCompact: { fontSize: 15 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tipDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  tipText: { flex: 1 },
  patternPlaceholder: { gap: 8 },
  pattern: { gap: 4 },
  patternTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  skipCard: { gap: 10 },
  skipRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skipLabel: { width: 132 },
  skipTrack: { flex: 1, height: 6, overflow: 'hidden' },
  skipFill: { height: 6 },
  skipCount: { minWidth: 20, fontWeight: '600', textAlign: 'right', fontVariant: ['tabular-nums'] },
  semibold: { fontWeight: '600' },
  medium: { fontWeight: '500' },
  tabular: { fontVariant: ['tabular-nums'] },
  learning: { gap: 16, paddingVertical: 8 },
  dormantSignal: { height: 84, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  signalBar: { flex: 1, minHeight: 8 },
  learningRows: { gap: 0 },
  learningRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
