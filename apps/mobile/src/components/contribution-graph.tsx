import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EmptyView } from '@/components/ui/states';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { spacing } from '@/theme/spacing';
import type { HeatmapDayDto } from '@/features/progress/use-history';

const CELL_SIZE = 16;
const CELL_GAP = 4;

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

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText variant="small" color="textSecondary">
        {label}
      </ThemedText>
      <ThemedText variant="body">{value}</ThemedText>
    </View>
  );
}

export function ContributionGraph({
  days,
  selected,
  onSelect,
}: {
  days: HeatmapDayDto[];
  selected: HeatmapDayDto | null;
  onSelect: (day: HeatmapDayDto) => void;
}) {
  const theme = useTheme();

  if (days.length === 0 || days.every((day) => day.value === 0)) {
    return (
      <EmptyView
        title="Your history will grow here"
        hint="Start completing habits and this map will become your visual history."
      />
    );
  }

  const weeks = groupByWeeks(days);

  return (
    <View style={styles.container}>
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
                    accessibilityRole="button"
                    accessibilityLabel={`${day.date}, momentum ${day.momentumScore ?? 'none'}`}
                    onPress={() => onSelect(day)}
                    style={[
                      styles.cell,
                      {
                        width: CELL_SIZE,
                        height: CELL_SIZE,
                        backgroundColor: cellColor(day.value, theme),
                        borderRadius: theme.radius.sm,
                        borderWidth: selected?.date === day.date ? 2 : 0,
                        borderColor: theme.colors.accentPrimary,
                      },
                    ]}
                  />
                ),
              )}
            </View>
          ))}
        </View>
      </ScrollView>
      <ThemedText variant="caption" color="textSecondary">
        Intensity: Momentum (0–100)
      </ThemedText>
      {selected ? (
        <View style={styles.details}>
          <ThemedText variant="subtitle">{selected.date}</ThemedText>
          <DetailRow label="Momentum" value={selected.momentumScore?.toString() ?? '—'} />
          <DetailRow label="Focused" value={formatMinutes(selected.workMinutes)} />
          <DetailRow label="Tasks" value={selected.completedTasks.toString()} />
          <DetailRow label="Habits" value={selected.completedHabits.toString()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  weeks: {
    flexDirection: 'row',
    gap: CELL_GAP,
  },
  week: {
    flexDirection: 'column',
    gap: CELL_GAP,
  },
  cell: {},
  details: {
    gap: spacing.xs,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
});
