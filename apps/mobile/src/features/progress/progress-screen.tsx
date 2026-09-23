import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { MomentumCard } from '@/components/momentum-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/states';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useMomentum } from './use-momentum';
import { useHeatmap, useHistory, type HeatmapDayDto, type HistoryRangeParam } from './use-history';

const CELL_SIZE = 13;
const CELL_GAP = 3;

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

function cellColor(value: number, theme: ReturnType<typeof useTheme>): string {
  if (value <= 0) return theme.colors.backgroundSecondary;
  if (value < 40) return theme.colors.momentumLow;
  if (value < 70) return theme.colors.momentumMedium;
  return theme.colors.momentumHigh;
}

type WeekColumn = (HeatmapDayDto | null)[];

function groupByWeeks(days: HeatmapDayDto[]): WeekColumn[] {
  const weeks: WeekColumn[] = [];
  let current: WeekColumn = [];
  for (const day of days) {
    const weekday = new Date(`${day.date}T00:00:00`).getDay();
    const mondayBased = (weekday + 6) % 7;
    if (current.length === 0) {
      for (let i = 0; i < mondayBased; i += 1) current.push(null);
    }
    current.push(day);
    if (current.length === 7) {
      weeks.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    while (current.length < 7) current.push(null);
    weeks.push(current);
  }
  return weeks;
}

function Heatmap({
  days,
  selected,
  onSelect,
}: {
  days: HeatmapDayDto[];
  selected: HeatmapDayDto | null;
  onSelect: (day: HeatmapDayDto) => void;
}) {
  const theme = useTheme();
  const weeks = groupByWeeks(days);

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.weeks}>
          {weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.week}>
              {week.map((day, dayIndex) =>
                day === null ? (
                  <View
                    key={dayIndex}
                    style={[styles.cell, { width: CELL_SIZE, height: CELL_SIZE }]}
                  />
                ) : (
                  <Pressable
                    key={day.date}
                    testID={`heatmap-day-${day.date}`}
                    onPress={() => onSelect(day)}
                    style={[
                      styles.cell,
                      {
                        width: CELL_SIZE,
                        height: CELL_SIZE,
                        backgroundColor: cellColor(day.value, theme),
                        borderWidth: selected?.date === day.date ? 1 : 0,
                        borderColor: theme.colors.textPrimary,
                      },
                    ]}
                  />
                ),
              )}
            </View>
          ))}
        </View>
      </ScrollView>
      <ThemedText variant="caption" color="textSecondary" style={styles.metricLabel}>
        Intensity: Momentum (0–100)
      </ThemedText>
      {selected ? (
        <Card>
          <ThemedText variant="subtitle">{selected.date}</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            Momentum {selected.momentumScore ?? '—'} · {formatMinutes(selected.workMinutes)} ·
            Tasks {selected.completedTasks}
          </ThemedText>
        </Card>
      ) : null}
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
        <LoadingView text="Loading progress…" />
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
        <LoadingView text="Loading progress…" />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <ThemedText variant="title">Progress</ThemedText>

        <MomentumCard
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
              variant={range === option.value ? 'primary' : 'ghost'}
              onPress={() => setRange(option.value)}
              testID={`range-${option.value}`}
            />
          ))}
        </View>

        <Card>
          <ThemedText variant="small" color="textSecondary">
            CUMULATIVE EFFORT
          </ThemedText>
          <ThemedText variant="title">{formatMinutes(historyData.workMinutes)}</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {historyData.sessions} sessions · {historyData.tasksCompleted} tasks ·{' '}
            {historyData.habitsLogged} habits
          </ThemedText>
        </Card>

        <ThemedText variant="subtitle">Activity</ThemedText>
        <Heatmap days={heatmapData.days} selected={selectedDay} onSelect={setSelectedDay} />

        <ThemedText variant="subtitle">Where time went</ThemedText>
        {historyData.byArea.length === 0 ? (
          <EmptyView title="No activity yet" hint="Log work sessions to see breakdown" />
        ) : (
          historyData.byArea.map((area) => (
            <Card key={area.areaId ?? 'unassigned'}>
              <ThemedText variant="subtitle">{area.areaTitle ?? 'Other'}</ThemedText>
              {area.goalTitle ? (
                <ThemedText variant="small" color="textSecondary">
                  {area.goalTitle}
                </ThemedText>
              ) : null}
              <ThemedText variant="small" color="textSecondary">
                {formatMinutes(area.workMinutes)} · {area.sessions} sessions ·{' '}
                {area.tasksCompleted} tasks
              </ThemedText>
            </Card>
          ))
        )}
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
    gap: 12,
    paddingBottom: 16,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  weeks: {
    flexDirection: 'row',
    gap: CELL_GAP,
  },
  week: {
    flexDirection: 'column',
    gap: CELL_GAP,
  },
  cell: {
    borderRadius: 3,
  },
  metricLabel: {
    marginTop: 6,
  },
});
