import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ContributionGraph } from '@/components/contribution-graph';
import { Button } from '@/components/ui/button';
import { Divider } from '@/components/divider';
import { EmptyView, ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { MomentumView } from '@/components/momentum-view';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { spacing } from '@/theme/spacing';
import { useMomentum } from './use-momentum';
import { useHeatmap, useHistory, type AreaHistoryDto, type HeatmapDayDto, type HistoryRangeParam } from './use-history';

const RANGES: { label: string; value: HistoryRangeParam }[] = [
  { label: '3M', value: 'THREE_MONTHS' },
  { label: '6M', value: 'SIX_MONTHS' },
  { label: '1Y', value: 'TWELVE_MONTHS' },
];

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function AreaRow({ area, maxMinutes }: { area: AreaHistoryDto; maxMinutes: number }) {
  const theme = useTheme();
  const width = maxMinutes > 0 ? Math.max(4, Math.round((area.workMinutes / maxMinutes) * 100)) : 0;

  return (
    <View style={styles.area}>
      <View style={styles.areaHeader}>
        <View style={styles.areaInfo}>
          <ThemedText variant="body">{area.areaTitle ?? 'Other'}</ThemedText>
          {area.goalTitle ? (
            <ThemedText variant="small" color="textSecondary">
              {area.goalTitle}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText variant="body">{formatMinutes(area.workMinutes)}</ThemedText>
      </View>
      <View
        style={[
          styles.bar,
          { backgroundColor: theme.colors.backgroundSecondary, borderRadius: theme.radius.full },
        ]}>
        <View
          style={[
            styles.barFill,
            {
              width: `${width}%`,
              backgroundColor: theme.colors.accentSoft,
              borderRadius: theme.radius.full,
            },
          ]}
        />
      </View>
      <ThemedText variant="small" color="textSecondary">
        {area.sessions} sessions · {area.tasksCompleted} tasks
      </ThemedText>
    </View>
  );
}

export function ProgressScreen() {
  const [range, setRange] = useState<HistoryRangeParam>('THREE_MONTHS');
  const [selectedDay, setSelectedDay] = useState<HeatmapDayDto | null>(null);
  const router = useRouter();
  const momentum = useMomentum();
  const history = useHistory(range);
  const heatmap = useHeatmap();

  if (momentum.isPending || history.isPending || heatmap.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const error = momentum.error ?? history.error ?? heatmap.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? error.message : 'Request failed'}
          onRetry={() => {
            void momentum.refetch();
            void history.refetch();
            void heatmap.refetch();
          }}
        />
      </Screen>
    );
  }

  const historyData = history.data;
  const heatmapData = heatmap.data;
  const momentumData = momentum.data;

  if (!historyData || !heatmapData || !momentumData) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const maxAreaMinutes = Math.max(0, ...historyData.byArea.map((area) => area.workMinutes));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>Your progress</SectionLabel>

        <MomentumView
          score={momentumData.score}
          weekChange={momentumData.weekChange}
          streak={momentumData.streak}
          trend7d={momentumData.trend7d}
        />

        <View style={styles.rangeRow}>
          {RANGES.map((option) => (
            <Button
              key={option.value}
              title={option.label}
              variant={range === option.value ? 'secondary' : 'ghost'}
              onPress={() => setRange(option.value)}
              testID={`range-${option.value}`}
            />
          ))}
        </View>

        <View>
          <SectionLabel>Total effort</SectionLabel>
          <ThemedText variant="hero" testID="total-effort">
            {formatMinutes(historyData.workMinutes)}
          </ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {historyData.sessions} sessions · {historyData.tasksCompleted} tasks ·{' '}
            {historyData.habitsLogged} habits · {historyData.resultsRecorded} results
          </ThemedText>
        </View>

        <Divider />

        <View style={styles.group}>
          <SectionLabel>Activity</SectionLabel>
          <ContributionGraph
            days={heatmapData.days}
            selected={selectedDay}
            onSelect={setSelectedDay}
          />
        </View>

        <View style={styles.group}>
          <SectionLabel>Where time went</SectionLabel>
          {historyData.byArea.length === 0 ? (
            <View style={styles.group}>
              <EmptyView title="No activity yet" hint="Log work sessions to see breakdown" />
              <Button
                title="+ Log work"
                variant="ghost"
                onPress={() => router.push('/log')}
                testID="log-work-empty"
              />
            </View>
          ) : (
            historyData.byArea.map((area) => (
              <AreaRow key={area.areaId ?? 'unassigned'} area={area} maxMinutes={maxAreaMinutes} />
            ))
          )}
        </View>

        <Button
          title="Session history"
          variant="ghost"
          onPress={() => router.push('/progress/history')}
          testID="open-history"
        />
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
  rangeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  area: {
    gap: spacing.xs,
  },
  areaHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm2,
  },
  areaInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  bar: {
    height: 6,
  },
  barFill: {
    height: 6,
  },
});
