import { t, useTranslation, errorMessage, countOf, currentLocaleTag, formatMinutes } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import { ContributionGraph } from '@/components/contribution-graph';
import { EmptyState, SectionHeader, StreakBadge, TrackTag } from '@/components/design';
import { CountUp } from '@/components/design/count-up';
import { useGrowStyle } from '@/components/design/motion';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { monthLong } from '@/lib/date';
import type { TrackStreak } from '@/local-data/progress/track-streak';
import { trackColors } from '@/theme/track-color';
import { useGoals, useTrackStreaks } from '@/features/goals/use-goals';
import type { GoalDto } from '@/features/goals/types';
import { useSessions } from '@/features/history/use-history';
import type { WorkSessionListItemDto } from '@/features/history/types';
import {
  useHeatmap,
  useHistory,
  type HeatmapDayDto,
  type HistoryRangeParam,
} from './use-history';

const RANGES: { label: string; value: HistoryRangeParam; heading: string }[] = [
  { label: '3 months', value: 'THREE_MONTHS', heading: 'Accumulated in 3 months' },
  { label: '6 months', value: 'SIX_MONTHS', heading: 'Accumulated in 6 months' },
  { label: '1 year', value: 'TWELVE_MONTHS', heading: 'Accumulated in 1 year' },
];

const CHART_WEEKS = 13;

function WeekBar({ height, color, delayMs }: { height: number; color: string; delayMs: number }) {
  const theme = useTheme();
  const grow = useGrowStyle('y', delayMs);
  return (
    <Animated.View
      style={[styles.rhythmBar, { height, backgroundColor: color, borderRadius: theme.radius.xs }, grow]}
    />
  );
}

function TrackBar({ percent, color }: { percent: number; color: string }) {
  const theme = useTheme();
  const grow = useGrowStyle('x');
  return (
    <Animated.View
      style={[styles.railFill, { width: `${percent}%`, backgroundColor: color, borderRadius: theme.radius.full }, grow]}
    />
  );
}

function WeeklyEffortBars({ days }: { days: HeatmapDayDto[] }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  // Group heatmap days into Monday-based weeks and take the latest 13.
  const weeks: { startDate: string; minutes: number }[] = [];
  let bucketMinutes = 0;
  let bucketStart: string | null = null;
  let bucketCount = 0;
  for (const day of days) {
    const weekday = (new Date(`${day.date}T00:00:00`).getDay() + 6) % 7;
    if (bucketStart === null) {
      bucketStart = day.date;
      bucketCount = weekday;
    }
    bucketMinutes += day.workMinutes;
    bucketCount += 1;
    if (bucketCount >= 7) {
      weeks.push({ startDate: bucketStart, minutes: bucketMinutes });
      bucketStart = null;
      bucketMinutes = 0;
      bucketCount = 0;
    }
  }
  if (bucketStart !== null) {
    weeks.push({ startDate: bucketStart, minutes: bucketMinutes });
  }
  const recent = weeks.slice(-CHART_WEEKS);
  const max = Math.max(1, ...recent.map((week) => week.minutes));

  if (recent.length === 0 || recent.every((week) => week.minutes === 0)) {
    return (
      <ThemedText variant="small" color="textTertiary">
        {t("Daily effort bars appear after your first focused session.")}
      </ThemedText>
    );
  }

  const firstMonth = monthLong(recent[0].startDate);
  const midMonth = monthLong(recent[Math.floor(recent.length / 2)].startDate);
  const lastMonth = monthLong(recent[recent.length - 1].startDate);
  const monthLabels = [firstMonth, midMonth, lastMonth].filter(
    (label, index, all) => index === 0 || label !== all[index - 1],
  );

  return (
    <View style={styles.chartWrap}>
      <View style={styles.rhythm} testID="effort-rhythm" accessibilityLabel={t("Daily effort over recent weeks")}>
        {recent.map((week, index) => {
          const latest = index === recent.length - 1;
          const height = week.minutes > 0 ? Math.max(6, Math.round((week.minutes / max) * 74)) : 4;
          return (
            <WeekBar
              key={week.startDate}
              height={height}
              delayMs={index * 40}
              color={
                week.minutes === 0
                  ? theme.colors.progressTrack
                  : latest
                    ? theme.colors.accentPrimary
                    : theme.colors.meterLow
              }
            />
          );
        })}
      </View>
      <View style={styles.chartMonths}>
        {monthLabels.map((label, index) => (
          <ThemedText key={`${label}-${index}`} variant="caption" color="textTertiary">
            {label}
          </ThemedText>
        ))}
      </View>
    </View>
  );
}

type GoalProgressItem = {
  goal: GoalDto;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
};

function GoalProgressRow({
  item,
  totalGoalMinutes,
  streak,
  onPress,
}: {
  item: GoalProgressItem;
  totalGoalMinutes: number;
  streak?: TrackStreak;
  onPress: () => void;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const color = trackColors(theme.colors, item.goal.color).fill;
  const share = totalGoalMinutes > 0 ? item.workMinutes / totalGoalMinutes : 0;
  const percent = Math.round(share * 100);
  const details = [
    item.sessions > 0 ? countOf(item.sessions, 'session') : null,
    item.tasksCompleted > 0 ? countOf(item.tasksCompleted, 'task') : null,
    streak?.enabled && streak.currentWeek
      ? t('weekly norm {{0}} of {{1}}', streak.currentWeek.doneDays, streak.currentWeek.targetDays)
      : null,
    streak?.enabled && streak.isFirstWeek ? t('first week') : null,
  ].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.goal.title}. ${t("Open track")}`}
      onPress={onPress}
      testID={`progress-goal-${item.goal.id}`}
      style={styles.trackRow}>
      <View style={styles.trackHead}>
        <View style={[styles.trackDot, { backgroundColor: color }]} />
        <ThemedText variant="body" style={styles.trackName} numberOfLines={1}>
          {item.goal.title}
        </ThemedText>
        <StreakBadge
          streak={streak}
          showQuietOff
          testID={`progress-goal-streak-${item.goal.id}`}
        />
      </View>
      <View style={styles.trackEffortRow}>
        <ThemedText variant="section" style={styles.tabular} testID={`goal-effort-${item.goal.id}`}>
          {formatMinutes(item.workMinutes)}
        </ThemedText>
        {item.workMinutes > 0 && totalGoalMinutes > 0 ? (
          <ThemedText variant="small" color="textTertiary">
            {t("{{0}}% of all work", percent)}
          </ThemedText>
        ) : null}
      </View>
      <View
        testID={`goal-rail-${item.goal.id}`}
        style={[styles.rail, { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full }]}>
        {share > 0 ? (
          <TrackBar percent={Math.min(100, Math.max(4, percent))} color={color} />
        ) : null}
      </View>
      <ThemedText variant="caption" color="textSecondary">
        {details || t("No linked effort yet")}
      </ThemedText>
    </Pressable>
  );
}

function MilestoneRow({
  session,
  goal,
}: {
  session: WorkSessionListItemDto;
  goal?: GoalDto;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const date = new Date(session.startedAt).toLocaleDateString(currentLocaleTag(), {
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={styles.milestone}>
      <ThemedText variant="body">{session.resultNote}</ThemedText>
      <View style={styles.milestoneMeta}>
        {goal ? (
          <TrackTag name={goal.title} color={goal.color} />
        ) : session.goalTitle ? (
          <ThemedText variant="caption" color="textSecondary">{session.goalTitle}</ThemedText>
        ) : null}
        <ThemedText variant="caption" color="textTertiary">{date}</ThemedText>
      </View>
    </View>
  );
}

export function ProgressScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const [range, setRange] = useState<HistoryRangeParam>('THREE_MONTHS');
  const [selectedDay, setSelectedDay] = useState<HeatmapDayDto | null>(null);
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const theme = useTheme();
  const history = useHistory(range);
  const heatmap = useHeatmap();
  const goals = useGoals();
  const streaks = useTrackStreaks();
  const sessions = useSessions(50);

  if (history.isPending || heatmap.isPending || goals.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const error = history.error ?? heatmap.error ?? goals.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? errorMessage(error) : t("Request failed")}
          onRetry={() => {
            void history.refetch();
            void heatmap.refetch();
            void goals.refetch();
          }}
        />
      </Screen>
    );
  }

  const historyData = history.data;
  const heatmapData = heatmap.data;
  const goalData = goals.data;

  if (!historyData || !heatmapData || !goalData) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const hasHistory =
    historyData.workMinutes > 0 ||
    historyData.sessions > 0 ||
    historyData.tasksCompleted > 0 ||
    historyData.habitsLogged > 0 ||
    heatmapData.days.some((day) => day.workMinutes > 0 || (day.momentumScore ?? 0) > 0);
  const activeGoals = goalData.filter((goal) => goal.status !== 'ARCHIVED');
  const goalsById = new Map(goalData.map((goal) => [goal.id, goal]));
  const goalProgress: GoalProgressItem[] = activeGoals.map((goal) => {
    const historyForGoal = historyData.byArea.filter((area) => area.goalId === goal.id);
    return {
      goal,
      workMinutes: historyForGoal.reduce((sum, area) => sum + area.workMinutes, 0),
      sessions: historyForGoal.reduce((sum, area) => sum + area.sessions, 0),
      tasksCompleted: historyForGoal.reduce((sum, area) => sum + area.tasksCompleted, 0),
    };
  }).sort((left, right) => right.workMinutes - left.workMinutes);
  const totalGoalMinutes = Math.max(
    historyData.workMinutes,
    goalProgress.reduce((sum, item) => sum + item.workMinutes, 0),
  );
  const milestones = (sessions.data ?? [])
    .filter((session) => session.status === 'COMPLETED' && session.goalId && session.resultNote?.trim())
    .slice(0, 5);
  const selectedRange = RANGES.find((option) => option.value === range) ?? RANGES[0];
  const avgActiveDayMinutes = historyData.activeDays > 0
    ? Math.round(historyData.workMinutes / historyData.activeDays)
    : 0;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        <View style={styles.headerRow}>
          <ThemedText variant="title" style={styles.headerTitle}>{t("Progress")}</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Profile")}
            hitSlop={4}
            onPress={() => router.push('/profile')}
            testID="open-profile"
            style={({ pressed }) => [
              styles.profileButton,
              {
                backgroundColor: theme.colors.backgroundElevated,
                borderColor: theme.colors.separator,
                borderRadius: theme.radius.full,
                opacity: pressed ? 0.72 : 1,
              },
            ]}>
            <Ionicons name="person-outline" size={20} color={theme.colors.textSecondary} />
          </Pressable>
        </View>

        {hasHistory ? (
          <SegmentedControl
            value={range}
            onChange={setRange}
            options={RANGES.map((option) => ({ value: option.value, label: t(option.label) }))}
            testID="progress-range"
          />
        ) : null}

        {hasHistory ? (
          <View style={[styles.card, cardSurface(theme)]} testID="progress-hero">
            <View style={styles.heroHead}>
              <ThemedText variant="caption" color="textSecondary" style={styles.semibold}>
                {t(selectedRange.heading)}
              </ThemedText>
              <CountUp
                variant="metric"
                testID="total-effort"
                value={historyData.workMinutes}
                format={formatMinutes}
              />
              {historyData.activeDays > 0 ? (
                <ThemedText variant="caption" color="textSecondary" testID="progress-summary">
                  {t("avg {{0}} per day · {{1}}", formatMinutes(avgActiveDayMinutes), countOf(historyData.activeDays, 'activeDay'))}
                </ThemedText>
              ) : null}
            </View>
            <WeeklyEffortBars days={heatmapData.days} />
          </View>
        ) : (
          <EmptyState
            headline={t("Your history starts with one action.")}
            body={t("Record focused work and this space will become evidence of your path.")}
            actions={
              <Button
                title={t("Log focused work")}
                onPress={() => router.push('/log')}
                testID="log-work-empty"
                fullWidth
              />
            }
          />
        )}

        <View style={styles.group}>
          <SectionHeader
            title={t("Tracks")}
            action={goalProgress.length > 0 ? { label: t("All tracks"), onPress: () => router.push('/goals') } : undefined}
            testID="progress-tracks"
          />
          {goalProgress.length > 0 ? (
            <View style={[styles.card, cardSurface(theme)]}>
              {goalProgress.map((item, index) => (
                <Fragment key={item.goal.id}>
                  {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                  <GoalProgressRow
                    item={item}
                    totalGoalMinutes={totalGoalMinutes}
                    streak={streaks.data?.[item.goal.id]}
                    onPress={() => router.push(`/goals?goalId=${item.goal.id}`)}
                  />
                </Fragment>
              ))}
            </View>
          ) : (
            <EmptyState
              headline={t("Name the direction you want to build.")}
              body={t("Habits, tasks and every focused session will gather beneath it.")}
              actions={<Button title={t("Create your first track")} variant={hasHistory ? 'primary' : 'secondary'} onPress={() => router.push('/goals/new')} fullWidth />}
            />
          )}
        </View>

        {hasHistory ? (
          <View style={styles.group}>
            <SectionHeader title={t("Contribution history")} />
            <View style={[styles.card, cardSurface(theme)]}>
              <ContributionGraph
                days={heatmapData.days}
                selected={selectedDay}
                onSelect={setSelectedDay}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.group}>
          <SectionHeader
            title={t("Recent milestones")}
            action={milestones.length > 0 ? { label: t("All"), onPress: () => router.push('/progress/history') } : undefined}
          />
          <View style={[styles.card, cardSurface(theme)]}>
            {sessions.isPending ? (
              <ThemedText variant="small" color="textTertiary">{t("Loading history…")}</ThemedText>
            ) : sessions.isError ? (
              <ThemedText variant="small" color="textSecondary">{t("Recent results are unavailable.")}</ThemedText>
            ) : milestones.length > 0 ? (
              milestones.map((session, index) => (
                <Fragment key={session.id}>
                  {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
                  <MilestoneRow
                    session={session}
                    goal={session.goalId ? goalsById.get(session.goalId) : undefined}
                  />
                </Fragment>
              ))
            ) : (
              <ThemedText variant="small" color="textSecondary">
                {t("Complete a focus session in a track and record a result to create your first milestone.")}
              </ThemedText>
            )}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Session history")}
          onPress={() => router.push('/progress/history')}
          testID="open-history"
          style={({ pressed }) => [
            styles.linkCard,
            cardSurface(theme),
            tactileStyle({ pressed, edgeColor: theme.colors.separator, depth: theme.edge.card, reducedMotion }),
          ]}>
          <ThemedText variant="body">{t("Session history")}</ThemedText>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 20, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { flex: 1 },
  profileButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  group: { gap: 10 },
  card: { paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  divider: { height: StyleSheet.hairlineWidth },
  heroHead: { gap: 2 },
  semibold: { fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
  chartWrap: { gap: 6 },
  rhythm: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 76 },
  rhythmBar: { flex: 1 },
  chartMonths: { flexDirection: 'row', justifyContent: 'space-between' },
  trackRow: { gap: 6 },
  trackHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trackDot: { width: 10, height: 10, borderRadius: 5 },
  trackName: { flex: 1, fontWeight: '600' },
  trackEffortRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  rail: { height: 10, overflow: 'hidden' },
  railFill: { height: 10 },
  milestone: { gap: 4, alignItems: 'flex-start' },
  milestoneMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  linkCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 16 },
});
