import { t, useTranslation, enumLabel, systemMessage, errorMessage, currentLocaleTag, plural, countOf, formatMinutes } from '@/lib/i18n';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Divider } from '@/components/divider';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { TrackTag } from '@/components/design';
import { useTheme } from '@/hooks/use-theme';
import { trackColors } from '@/theme/track-color';
import { formatLocalDate, weekdayName } from '@/lib/date';
import { daysBetween } from '@/local-data/time';
import type { WeeklyTrackDto } from './types';
import { usePatterns, useSkipReasons, useWeeklyReport, useAllAreas } from './use-analytics';

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function formatCondition(condition: string, areaTitles: Map<string, string>): string {
  if (condition.startsWith('weekday_')) return currentLocaleTag() === 'ru-RU' ? t(capitalize(condition.slice(8))) : `${capitalize(condition.slice(8))}s`;
  if (condition.startsWith('daypart_')) return enumLabel(condition.slice(8).toLowerCase());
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

export function AnalyticsScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const weekly = useWeeklyReport();
  const patterns = usePatterns();
  const skipReasons = useSkipReasons();
  const areas = useAllAreas();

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
  const hasWeeklyOutput = report.totals.workMinutes > 0
    || report.totals.tasksCompleted > 0
    || report.totals.habitsLogged > 0
    || report.rhythm.scheduledBlocks > 0
    || report.realResults.length > 0;
  const learning = !hasWeeklyOutput && patternList.length === 0 && skipList.length === 0;
  const hasInsightEvidence = report.baseline.activeDays >= 10;
  const activeDayPercent = report.rhythm.periodDays === 0
    ? 0
    : Math.min(100, Math.round((report.rhythm.activeDays / report.rhythm.periodDays) * 100));
  const busiestTrackMinutes = Math.max(1, ...report.byTrack.map((track) => track.workMinutes));
  const change = report.workChangePercent == null
    ? null
    : t("{{0}}{{1}}% vs last week", report.workChangePercent >= 0 ? '+' : '', Math.round(report.workChangePercent));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.header}>
          <ThemedText variant="micro" color="accentPrimary">{t("Statistics")}</ThemedText>
          <ThemedText variant="title">{t("Patterns in your effort")}</ThemedText>
          <ThemedText variant="small" color="textTertiary">{t("Observations from your own history — never invented causes.")}</ThemedText>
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
              {[t("Strongest days"), t("Productive hours"), t("Common friction")].map((label) => (
                <View key={label} style={[styles.learningRow, { borderBottomColor: theme.colors.separator }]}>
                  <ThemedText variant="body">{t(label)}</ThemedText>
                  <ThemedText variant="caption" color="textTertiary">{t("waiting for evidence")}</ThemedText>
                </View>
              ))}
            </View>
            <Button title={t("Go to Today")} onPress={() => router.push('/')} fullWidth />
          </View>
        ) : (
          <>
            <View
              style={[
                styles.weekHero,
                {
                  backgroundColor: theme.colors.accentFaint,
                  borderColor: theme.colors.accentBorder,
                  borderRadius: theme.radius.lg,
                },
              ]}>
              <ThemedText variant="micro" color="accentPrimary" numberOfLines={1}>{`${t("This week")} · ${formatLocalDate(report.from, { month: 'short' })} – ${formatLocalDate(report.to, { month: 'short' })}`}</ThemedText>
              <ThemedText variant="caption" color="textTertiary">{t("Focused this week")}</ThemedText>
              <ThemedText variant="metric">{formatMinutes(report.totals.workMinutes)}</ThemedText>
              {change ? <ThemedText variant="small" color="accentPrimary">{change}</ThemedText> : null}
            </View>

            <View style={styles.section}>
              <SectionLabel>{t("Weekly rhythm")}</SectionLabel>
              <View style={[styles.rhythmCard, { borderColor: theme.colors.separator, borderRadius: theme.radius.lg }]}>
                <View style={styles.rhythmHeader}>
                  <View style={styles.stat}>
                    <ThemedText variant="headline">{t("{{0}} of {{1}} active days", report.rhythm.activeDays, report.rhythm.periodDays)}</ThemedText>
                    <ThemedText variant="caption" color="textTertiary">{t("Active days")}</ThemedText>
                  </View>
                  <ThemedText variant="title" color="accentPrimary">{activeDayPercent}%</ThemedText>
                </View>
                <View
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: report.rhythm.periodDays, now: report.rhythm.activeDays }}
                  style={[styles.rhythmTrack, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}
                >
                  <View
                    testID="weekly-rhythm-progress"
                    style={[
                      styles.rhythmFill,
                      {
                        width: `${activeDayPercent}%`,
                        backgroundColor: theme.colors.accentPrimary,
                        borderRadius: theme.radius.full,
                      },
                    ]}
                  />
                </View>
                <ThemedText variant="caption" color="textSecondary">{t("Calendar blocks")}</ThemedText>
                <View style={[styles.rhythmStats, { borderTopColor: theme.colors.separator }]}>
                  <View style={[styles.stat, styles.metricStat]}><ThemedText variant="headline">{report.rhythm.scheduledBlocks}</ThemedText><ThemedText variant="caption" color="textTertiary">{t("Scheduled blocks")}</ThemedText></View>
                  <View style={[styles.stat, styles.metricStat]}><ThemedText variant="headline">{report.rhythm.completedBlocks}</ThemedText><ThemedText variant="caption" color="textTertiary">{t("Completed blocks")}</ThemedText></View>
                  <View style={[styles.stat, styles.metricStat]}><ThemedText variant="headline">{report.rhythm.missedBlocks}</ThemedText><ThemedText variant="caption" color="textTertiary">{t("Missed blocks")}</ThemedText></View>
                </View>
                <ThemedText variant="caption" color="textTertiary">{t("Missed means skipped or left unfinished after its scheduled end.")}</ThemedText>
              </View>
            </View>

            <View style={styles.section}>
              <SectionLabel>{t("Weekly output")}</SectionLabel>
              <View style={[styles.outputStats, { borderColor: theme.colors.separator, borderRadius: theme.radius.lg }]}>
                <View style={[styles.stat, styles.metricStat]}><ThemedText variant="title">{report.totals.sessions}</ThemedText><ThemedText variant="caption" color="textTertiary">{plural(report.totals.sessions, 'session')}</ThemedText></View>
                <View style={[styles.stat, styles.metricStat]}><ThemedText variant="title">{report.totals.tasksCompleted}</ThemedText><ThemedText variant="caption" color="textTertiary">{plural(report.totals.tasksCompleted, 'task')}</ThemedText></View>
                <View style={[styles.stat, styles.metricStat]}><ThemedText variant="title">{report.totals.habitsLogged}</ThemedText><ThemedText variant="caption" color="textTertiary">{plural(report.totals.habitsLogged, 'checkIn')}</ThemedText></View>
              </View>
              <ThemedText variant="caption" color="textTertiary">{t("Recorded results")}</ThemedText>
              {report.realResults.length > 0 ? report.realResults.map((result, index) => (
                <View key={`${index}-${result}`} style={styles.resultRow}>
                  <View style={[styles.resultDot, { backgroundColor: theme.colors.accentPrimary }]} />
                  <ThemedText variant="body" style={styles.resultText}>{result}</ThemedText>
                </View>
              )) : (
                <ThemedText variant="small" color="textSecondary">{t("No result notes recorded this week.")}</ThemedText>
              )}
            </View>

            {report.byTrack.length > 0 ? (
              <View style={styles.section} testID="weekly-tracks">
                <SectionLabel>{t("Tracks this week")}</SectionLabel>
                {report.byTrack.map((track) => (
                  <View key={track.goalId} style={styles.trackRow} testID={`weekly-track-${track.goalId}`}>
                    <View style={styles.patternTop}>
                      <View style={styles.trackTitle}><TrackTag name={track.title} color={track.color} /></View>
                      <ThemedText variant="body" color="textSecondary">
                        {track.workMinutes > 0 ? formatMinutes(track.workMinutes) : '—'}
                      </ThemedText>
                    </View>
                    {track.workMinutes > 0 ? (
                      <View style={[styles.skipTrack, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
                        <View style={[styles.skipFill, { width: `${Math.round((track.workMinutes / busiestTrackMinutes) * 100)}%`, backgroundColor: trackColors(theme.colors, track.color).base, borderRadius: theme.radius.full }]} />
                      </View>
                    ) : null}
                    <ThemedText variant="caption" color="textTertiary">
                      {[
                        track.sessions > 0
                          ? countOf(track.sessions, 'session')
                          : track.lastWorkDate
                            ? t('No work on it this week')
                            : null,
                        track.tasksCompleted > 0 ? countOf(track.tasksCompleted, 'task') : null,
                        track.results > 0 ? countOf(track.results, 'result') : null,
                        lastWorkLine(track, report.today, report.trackHistoryDays),
                      ].filter(Boolean).join(' · ')}
                    </ThemedText>
                  </View>
                ))}
                {report.untracked.workMinutes > 0 ? (
                  <View style={styles.patternTop} testID="weekly-untracked">
                    <ThemedText variant="body" color="textSecondary">{t('Outside tracks')}</ThemedText>
                    <ThemedText variant="body" color="textSecondary">{formatMinutes(report.untracked.workMinutes)}</ThemedText>
                  </View>
                ) : null}
              </View>
            ) : null}

            {hasInsightEvidence && (report.bestTime || report.bestDay) ? (
              <View style={styles.section}>
                <SectionLabel>{t("Where your rhythm is strongest")}</SectionLabel>
                <View style={[styles.insightPair, { borderColor: theme.colors.separator, borderRadius: theme.radius.lg }]}>
                  {report.bestDay ? (
                    <View style={styles.insight}>
                      <ThemedText variant="caption" color="textTertiary">{t("Strongest day")}</ThemedText>
                      <ThemedText variant="title">{weekdayName(report.bestDay.date)}</ThemedText>
                      <ThemedText variant="small" color="textSecondary">{formatMinutes(report.bestDay.workMinutes)}{" "}{t("focused")}</ThemedText>
                    </View>
                  ) : null}
                  {report.bestTime ? (
                    <View style={styles.insight}>
                      <ThemedText variant="caption" color="textTertiary">{t("Best working window")}</ThemedText>
                      <ThemedText variant="title">{report.bestTime.startTime.slice(0, 5)}–{report.bestTime.endTime.slice(0, 5)}</ThemedText>
                      <ThemedText variant="small" color="textSecondary">{formatMinutes(report.bestTime.workMinutes)}{" "}{t("observed")}</ThemedText>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            {hasInsightEvidence && report.recommendations.length > 0 ? (
              <View style={[styles.suggestion, { borderLeftColor: theme.colors.accentPrimary }]}>
                <SectionLabel>{t("Suggested next adjustment")}</SectionLabel>
                {report.recommendations.map((tip) => <ThemedText key={systemMessage(tip)} variant="body">{systemMessage(tip)}</ThemedText>)}
              </View>
            ) : null}

            {!hasInsightEvidence ? (
              <View style={[styles.suggestion, { borderLeftColor: theme.colors.accentBorder }]}>
                <SectionLabel>{t("Early signal")}</SectionLabel>
                <ThemedText variant="body" color="textSecondary">{t("This week is recorded. Strongest days and hours appear after at least 10 active days.")}</ThemedText>
              </View>
            ) : null}

            <Divider />

            <View style={styles.section}>
              <SectionLabel>{t("Observed patterns")}</SectionLabel>
              <ThemedText variant="caption" color="textTertiary">{t("Associations appear only after at least 10 observations and do not establish cause.")}</ThemedText>
              {patternList.length === 0 ? (
                <ThemedText variant="small" color="textSecondary">{t("No reliable pattern yet. Keep recording sessions to build enough evidence.")}</ThemedText>
              ) : null}
              {patternList.map((pattern) => (
                <View key={`${pattern.condition}-${pattern.comparison}`} style={[styles.pattern, { borderBottomColor: theme.colors.separator }]}>
                  <View style={styles.patternTop}>
                    <ThemedText variant="headline">{formatCondition(pattern.condition, areaTitles)}</ThemedText>
                    <ThemedText variant="headline" color="accentPrimary">{pattern.differencePercent >= 0 ? '+' : ''}{pattern.differencePercent}%</ThemedText>
                  </View>
                  <ThemedText variant="caption" color="textTertiary">{t("OBSERVED · vs")}{" "}{formatComparison(pattern.comparison)} · {pattern.observations}{t("observations")}</ThemedText>
                  <ThemedText variant="small" color="textSecondary">{t("INTERPRETATION ·")}{" "}{systemMessage(pattern.interpretation)}
                  </ThemedText>
                </View>
              ))}
            </View>
          </>
        )}

        {!learning && skipList.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel>{t("What interrupted the plan")}</SectionLabel>
            {/* Not the calendar's "Missed": these are the reasons given when skipping habits and tasks. */}
            <ThemedText variant="caption" color="textTertiary">{t("Reasons given when skipping habits and tasks, last 90 days")}</ThemedText>
            {skipList.map((item) => {
              const max = Math.max(...skipList.map((skip) => skip.count));
              return (
                <View key={item.reason} style={styles.skipItem}>
                  <View style={styles.patternTop}>
                    <ThemedText variant="body">{enumLabel(item.reason, item.label)}</ThemedText>
                    <ThemedText variant="body" color="textSecondary">{item.count}×</ThemedText>
                  </View>
                  <View style={[styles.skipTrack, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
                    <View style={[styles.skipFill, { width: `${Math.round((item.count / max) * 100)}%`, backgroundColor: theme.colors.accentPrimary, borderRadius: theme.radius.full }]} />
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 24, paddingBottom: 48 },
  header: { gap: 3 },
  section: { gap: 12 },
  trackRow: { gap: 6 },
  trackTitle: { flex: 1 },
  learning: { gap: 16, paddingVertical: 8 },
  dormantSignal: { height: 84, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  signalBar: { flex: 1, minHeight: 8 },
  learningRows: { gap: 0 },
  learningRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  weekHero: { gap: 8, padding: 20, borderWidth: StyleSheet.hairlineWidth },
  stat: { gap: 1 },
  metricStat: { flex: 1 },
  rhythmCard: { gap: 14, padding: 16, borderWidth: StyleSheet.hairlineWidth },
  rhythmHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 },
  rhythmTrack: { height: 8, overflow: 'hidden' },
  rhythmFill: { height: 8 },
  rhythmStats: { flexDirection: 'row', gap: 20, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  outputStats: { flexDirection: 'row', gap: 20, padding: 16, borderWidth: StyleSheet.hairlineWidth },
  resultRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  resultDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  resultText: { flex: 1 },
  insightPair: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  insight: { flex: 1, gap: 4, padding: 16 },
  suggestion: { gap: 8, paddingLeft: 16, borderLeftWidth: 2 },
  pattern: { gap: 5, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  patternTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  skipItem: { gap: 7 },
  skipTrack: { height: 6, overflow: 'hidden' },
  skipFill: { height: 6 },
});
