import { ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/states';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { usePatterns, useSkipReasons, useWeeklyReport, useAllAreas } from './use-analytics';

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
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
  const change =
    report.workChangePercent === null || report.workChangePercent === undefined
      ? null
      : `${report.workChangePercent >= 0 ? '+' : ''}${Math.round(report.workChangePercent)}% vs last week`;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <ThemedText variant="title">Analytics</ThemedText>

        <Card>
          <ThemedText variant="small" color="textSecondary">
            THIS WEEK · WEEK {report.weekNumber}
          </ThemedText>
          <ThemedText variant="title">{formatMinutes(report.totals.workMinutes)}</ThemedText>
          {change ? (
            <ThemedText variant="small" color="textSecondary">
              {change}
            </ThemedText>
          ) : null}
          {report.bestDay ? (
            <ThemedText variant="small" color="textSecondary">
              Best day: {report.bestDay.date} ({formatMinutes(report.bestDay.workMinutes)})
            </ThemedText>
          ) : null}
          {report.bestTime ? (
            <ThemedText variant="small" color="textSecondary">
              Best hours: {report.bestTime.startTime.slice(0, 5)}–
              {report.bestTime.endTime.slice(0, 5)}
            </ThemedText>
          ) : null}
        </Card>

        {report.recommendations.length > 0 ? (
          <Card>
            <ThemedText variant="small" color="textSecondary">
              SUGGESTIONS
            </ThemedText>
            {report.recommendations.map((tip) => (
              <ThemedText key={tip} variant="body">
                • {tip}
              </ThemedText>
            ))}
          </Card>
        ) : null}

        <ThemedText variant="subtitle">Observed patterns</ThemedText>
        {patternList.length === 0 ? (
          <EmptyView
            title="Not enough data yet"
            hint="Patterns appear after at least 10 similar observations"
          />
        ) : (
          patternList.map((pattern) => (
            <Card key={`${pattern.condition}-${pattern.comparison}`}>
              <ThemedText variant="body">
                {formatCondition(pattern.condition, areaTitles)}
              </ThemedText>
              <ThemedText variant="small" color="textSecondary">
                {pattern.differencePercent >= 0 ? '+' : ''}
                {pattern.differencePercent}% vs {formatComparison(pattern.comparison)} ·{' '}
                {pattern.observations} observations · {pattern.interpretation}
              </ThemedText>
            </Card>
          ))
        )}

        <ThemedText variant="subtitle">Skip reasons</ThemedText>
        {skipList.length === 0 ? (
          <EmptyView title="No skips recorded" hint="Skipped tasks and habits show up here" />
        ) : (
          <Card>
            {skipList.map((item) => (
              <View key={item.reason} style={styles.skipRow}>
                <ThemedText variant="body">{item.label}</ThemedText>
                <ThemedText variant="body" color="textSecondary">
                  {item.count}×
                </ThemedText>
              </View>
            ))}
          </Card>
        )}

        <Card>
          <ThemedText variant="small" color="textSecondary">
            SLEEP ↔ PRODUCTIVITY
          </ThemedText>
          <ThemedText variant="body">No health data yet</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            Connect health data to see how sleep relates to your work
          </ThemedText>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    paddingBottom: 16,
  },
  skipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
});
