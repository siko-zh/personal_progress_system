import { ScrollView, StyleSheet, View } from 'react-native';

import { Divider } from '@/components/divider';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/states';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
import { usePatterns, useSkipReasons, useWeeklyReport, useAllAreas } from './use-analytics';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function weekdayName(isoDate: string): string {
  return WEEKDAYS[new Date(`${isoDate}T00:00:00`).getDay()];
}

function formatCondition(condition: string, areaTitles: Map<string, string>): string {
  if (condition.startsWith('weekday_')) {
    return `${capitalize(condition.slice('weekday_'.length))}s`;
  }
  if (condition.startsWith('daypart_')) {
    return `${capitalize(condition.slice('daypart_'.length))}s`;
  }
  if (condition.startsWith('area_')) {
    const title = areaTitles.get(condition.slice('area_'.length));
    return title ? `"${title}" sessions` : 'Sessions in one area';
  }
  return condition;
}

function formatComparison(comparison: string): string {
  return comparison.replace(/_/g, ' ');
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function AnalyticsScreen() {
  const weekly = useWeeklyReport();
  const patterns = usePatterns();
  const skipReasons = useSkipReasons();
  const areas = useAllAreas();

  if (weekly.isPending || patterns.isPending || skipReasons.isPending) {
    return (
      <Screen>
        <LoadingView text="Loading analytics…" />
      </Screen>
    );
  }

  const error = weekly.error ?? patterns.error ?? skipReasons.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? error.message : 'Request failed'}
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
  if (!report) {
    return (
      <Screen>
        <LoadingView text="Loading analytics…" />
      </Screen>
    );
  }
  const patternList = patterns.data ?? [];
  const skipList = skipReasons.data ?? [];
  const areaTitles = new Map((areas.data ?? []).map((area) => [area.id, area.title]));
  const learning =
    report.totals.workMinutes === 0 && patternList.length === 0 && skipList.length === 0;
  const change =
    report.workChangePercent === null || report.workChangePercent === undefined
      ? null
      : `${report.workChangePercent >= 0 ? '+' : ''}${Math.round(report.workChangePercent)}% vs last week`;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>Analytics</SectionLabel>

        {learning ? (
          <View style={styles.group}>
            <ThemedText variant="title">We&apos;re still learning your patterns</ThemedText>
            <ThemedText variant="body" color="textSecondary">
              Keep using PPS and we&apos;ll show your best working hours, strongest days and
              common skip reasons.
            </ThemedText>
          </View>
        ) : (
          <View style={styles.group}>
            <View>
              <SectionLabel>
                This week · Week {report.weekNumber}
              </SectionLabel>
              <ThemedText variant="hero">{formatMinutes(report.totals.workMinutes)}</ThemedText>
              {change ? (
                <ThemedText variant="small" color="textSecondary">
                  {change}
                </ThemedText>
              ) : null}
            </View>

            {report.bestTime ? (
              <View>
                <SectionLabel>When you work best</SectionLabel>
                <ThemedText variant="title">
                  {report.bestTime.startTime.slice(0, 5)}–{report.bestTime.endTime.slice(0, 5)}
                </ThemedText>
                <ThemedText variant="small" color="textSecondary">
                  {formatMinutes(report.bestTime.workMinutes)} in that window
                </ThemedText>
              </View>
            ) : null}

            {report.bestDay ? (
              <View>
                <SectionLabel>Your strongest day</SectionLabel>
                <ThemedText variant="title">{weekdayName(report.bestDay.date)}</ThemedText>
                <ThemedText variant="small" color="textSecondary">
                  {formatMinutes(report.bestDay.workMinutes)} focused work
                </ThemedText>
              </View>
            ) : null}

            {report.recommendations.length > 0 ? (
              <View style={styles.group}>
                <SectionLabel>Suggestions</SectionLabel>
                {report.recommendations.map((tip) => (
                  <ThemedText key={tip} variant="body">
                    • {tip}
                  </ThemedText>
                ))}
              </View>
            ) : null}

            <Divider />

            <View style={styles.group}>
              <SectionLabel>Observed patterns</SectionLabel>
              {patternList.length === 0 ? (
                <EmptyView
                  title="Not enough data yet"
                  hint="Patterns appear after at least 10 similar observations"
                />
              ) : (
                patternList.map((pattern) => (
                  <View key={`${pattern.condition}-${pattern.comparison}`}>
                    <ThemedText variant="body">
                      {formatCondition(pattern.condition, areaTitles)}
                    </ThemedText>
                    <ThemedText variant="small" color="textSecondary">
                      {pattern.differencePercent >= 0 ? '+' : ''}
                      {pattern.differencePercent}% vs {formatComparison(pattern.comparison)} ·{' '}
                      {pattern.observations} observations · {pattern.interpretation}
                    </ThemedText>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        <View style={styles.group}>
          <SectionLabel>Skip reasons</SectionLabel>
          {skipList.length === 0 ? (
            <EmptyView title="No skips recorded" hint="Skipped tasks and habits show up here" />
          ) : (
            skipList.map((item, index) => (
              <View key={item.reason}>
                {index > 0 ? <Divider /> : null}
                <View style={styles.skipRow}>
                  <ThemedText variant="body">{item.label}</ThemedText>
                  <ThemedText variant="body" color="textSecondary">
                    {item.count}×
                  </ThemedText>
                </View>
              </View>
            ))
          )}
        </View>

        <View>
          <SectionLabel>Sleep ↔ productivity</SectionLabel>
          <ThemedText variant="body">No health data yet</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            Connect health data to see how sleep relates to your work
          </ThemedText>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm2,
    paddingBottom: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  skipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
});
