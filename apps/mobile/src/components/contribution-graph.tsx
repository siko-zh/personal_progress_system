import { formatLocalDate, isoWeekdayShort, monthShort } from '@/lib/date';
import { formatMinutes, t, useTranslation } from '@/lib/i18n';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { EmptyView } from '@/components/ui/states';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { spacing } from '@/theme/spacing';
import type { HeatmapDayDto } from '@/features/progress/use-history';

const CELL_SIZE = 16;
const CELL_GAP = 4;
const LABEL_HEIGHT = 16;
const WAVE_COLUMNS = 20;
const WAVE_STEP_MS = 30;
const WEEKDAY_LABEL_WIDTH = 24;
/** Rows labelled like a paper calendar margin: Monday, Wednesday, Friday. */
const LABELLED_ROWS = new Set([0, 2, 4]);

function cellColor(value: number, theme: ReturnType<typeof useTheme>): string {
  if (value <= 0) return theme.colors.heatmapEmpty;
  if (value < 40) return theme.colors.heatmapLow;
  if (value < 70) return theme.colors.heatmapMedium;
  return theme.colors.heatmapHigh;
}

/** Legend steps in the order the scale grows. */
const LEGEND_VALUES = [0, 20, 55, 85];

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

/** Columns a month name needs before the next one, so short names never overlap. */
const MONTH_LABEL_COLUMNS = 3;

/**
 * A month is named above the first week that starts in it. When two names
 * would collide, the later one wins: it marks a month that really begins
 * there, while the earlier one is usually a leftover partial month.
 */
function monthLabelsFor(weeks: WeekColumn[]): (string | null)[] {
  const firstDays = weeks.map((week) => week.find((day) => day !== null)?.date ?? null);
  const starts = firstDays.flatMap((date, index) =>
    date && (index === 0 || firstDays[index - 1]?.slice(0, 7) !== date.slice(0, 7)) ? [index] : [],
  );
  const kept = starts.filter(
    (index, position) =>
      position === starts.length - 1 || starts[position + 1] - index >= MONTH_LABEL_COLUMNS,
  );
  return firstDays.map((date, index) => (date && kept.includes(index) ? monthShort(date) : null));
}

function DetailRow({ label, value }: { label: string; value: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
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
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const contentWidthRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const scrollToLatest = () => {
    scrollRef.current?.scrollToEnd({ animated: false });
    if (contentWidthRef.current > viewportWidthRef.current && viewportWidthRef.current > 0) {
      setScrollLeft(contentWidthRef.current - viewportWidthRef.current);
    }
  };

  if (days.length === 0 || days.every((day) => day.value === 0)) {
    return (
      <EmptyView
        inline
        title={t("Your history will grow here")}
        hint={t("Every session, habit and result fills this map — a missed day never erases the rest.")}
      />
    );
  }

  const weeks = groupByWeeks(days);
  const monthLabels = monthLabelsFor(weeks);
  const colStride = CELL_SIZE + CELL_GAP;
  // Hide month labels whose starting column has scrolled past the left edge so no stray truncated glyph ("г.") lingers.
  const firstFullyVisibleWeek = scrollLeft > 0 ? Math.ceil(scrollLeft / colStride) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.map}>
        <View style={styles.weekdayLabels}>
          {Array.from({ length: 7 }, (_, row) => (
            <ThemedText key={row} variant="caption" color="textTertiary" style={styles.weekdayLabel}>
              {LABELLED_ROWS.has(row) ? isoWeekdayShort(row + 1) : ''}
            </ThemedText>
          ))}
        </View>
        {/* The newest week is the one people look for, so the map opens scrolled to it,
            also when the map itself settles narrower than its weeks after they were laid out. */}
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(event) => setScrollLeft(event.nativeEvent.contentOffset.x)}
          onContentSizeChange={(width) => {
            contentWidthRef.current = width;
            scrollToLatest();
          }}
          onLayout={(event) => {
            viewportWidthRef.current = event.nativeEvent.layout.width;
            scrollToLatest();
          }}
          testID="heatmap-scroll">
          <View style={styles.weeks}>
            {weeks.map((week, weekIndex) => (
              // One fade per column; the wave starts near the weeks visible after auto-scroll.
              <Animated.View
                key={weekIndex}
                entering={FadeIn.delay(Math.max(0, weekIndex - (weeks.length - WAVE_COLUMNS)) * WAVE_STEP_MS)}
                style={styles.week}>
                <View style={styles.monthCell}>
                  {monthLabels[weekIndex] && weekIndex >= firstFullyVisibleWeek ? (
                    // No numberOfLines: on web it caps the width at the 16 px week column and cuts «сент.» to «с…».
                    <ThemedText variant="caption" color="textTertiary" style={styles.monthLabel}>
                      {monthLabels[weekIndex]}
                    </ThemedText>
                  ) : null}
                </View>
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
                      accessibilityLabel={t("{{0}}, momentum {{1}}", formatLocalDate(day.date, { weekday: 'long' }), day.momentumScore ?? '—')}
                      hitSlop={14}
                      onPress={() => onSelect(day)}
                      style={[
                        styles.cell,
                        {
                          width: CELL_SIZE,
                          height: CELL_SIZE,
                          backgroundColor: cellColor(day.value, theme),
                          borderRadius: theme.radius.xs,
                          borderWidth: selected?.date === day.date ? 2 : 0,
                          borderColor: theme.colors.accentPrimary,
                        },
                      ]}
                    />
                  ),
                )}
              </Animated.View>
            ))}
          </View>
        </ScrollView>
      </View>
      <View style={styles.legend} testID="heatmap-legend">
        <ThemedText variant="caption" color="textSecondary" style={styles.legendTitle}>
          {t("Intensity: Momentum (0–100)")}
        </ThemedText>
        <View style={styles.legendScale}>
          <ThemedText variant="caption" color="textTertiary">{t("Less")}</ThemedText>
          {LEGEND_VALUES.map((value) => (
            <View
              key={value}
              style={{
                width: 12,
                height: 12,
                borderRadius: theme.radius.xs,
                backgroundColor: cellColor(value, theme),
              }}
            />
          ))}
          <ThemedText variant="caption" color="textTertiary">{t("More")}</ThemedText>
        </View>
      </View>
      {selected ? (
        <View style={styles.details}>
          <ThemedText variant="headline">{formatLocalDate(selected.date, { weekday: 'long' })}</ThemedText>
          <DetailRow label={t("Momentum")} value={selected.momentumScore?.toString() ?? '—'} />
          <DetailRow label={t("Focused")} value={formatMinutes(selected.workMinutes)} />
          <DetailRow label={t("Tasks")} value={selected.completedTasks.toString()} />
          <DetailRow label={t("Habits")} value={selected.completedHabits.toString()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  map: {
    flexDirection: 'row',
  },
  weekdayLabels: {
    width: WEEKDAY_LABEL_WIDTH,
    paddingTop: LABEL_HEIGHT + CELL_GAP,
    gap: CELL_GAP,
  },
  weekdayLabel: {
    height: CELL_SIZE,
    lineHeight: CELL_SIZE,
  },
  monthCell: {
    width: CELL_SIZE,
    height: LABEL_HEIGHT,
    overflow: 'visible',
  },
  // Wider than its week column: a name like «сент.» runs over the next empty columns.
  monthLabel: {
    position: 'absolute',
    left: 0,
    width: 44,
    lineHeight: LABEL_HEIGHT,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  legendTitle: {
    flexShrink: 1,
  },
  legendScale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CELL_GAP,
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
