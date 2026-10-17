import { t, useTranslation, errorMessage, countOf, currentLocaleTag, formatMinutes } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ContributionGraph } from '@/components/contribution-graph';
import { EmptyState } from '@/components/design';
import { Button } from '@/components/ui/button';
import { Divider } from '@/components/divider';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { ProgressRail } from '@/components/progress-rail';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { MomentumView } from '@/components/momentum-view';
import { MomentumBreakdownView } from './momentum-breakdown';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useGoals } from '@/features/goals/use-goals';
import type { GoalDto } from '@/features/goals/types';
import { useSessions } from '@/features/history/use-history';
import type { WorkSessionListItemDto } from '@/features/history/types';
import { useWeeklyReport } from '@/features/analytics/use-analytics';
import { useMomentum } from './use-momentum';
import {
  useHeatmap,
  useHistory,
  type HeatmapDayDto,
  type HistoryRangeParam,
} from './use-history';

const RANGES: { label: string; value: HistoryRangeParam }[] = [
  { label: '3M', value: 'THREE_MONTHS' },
  { label: '6M', value: 'SIX_MONTHS' },
  { label: '1Y', value: 'TWELVE_MONTHS' },
];

function SectionHeading({ children }: { children: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  return <SectionLabel>{children}</SectionLabel>;
}

function EffortRhythm({ days }: { days: HeatmapDayDto[] }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const recent = days.slice(-28);
  const max = Math.max(1, ...recent.map((day) => day.workMinutes));

  if (recent.every((day) => day.workMinutes === 0)) {
    return (
      <ThemedText variant="small" color="textTertiary">{t("Daily effort bars appear after your first focused session.")}</ThemedText>
    );
  }

  return (
    <View style={styles.rhythm} testID="effort-rhythm" accessibilityLabel={t("Daily effort over recent weeks")}>
      {recent.map((day) => {
        const ratio = day.workMinutes / max;
        return (
          <View key={day.date} style={styles.rhythmCol}>
            <View
              style={[
                styles.rhythmBar,
                {
                  height: Math.max(4, Math.round(ratio * 56)),
                  backgroundColor:
                    day.workMinutes > 0 ? theme.colors.momentumHigh : theme.colors.progressTrack,
                  borderRadius: theme.radius.sm,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

type GoalProgressItem = {
  goal: GoalDto;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
  weekMinutes: number;
};

function GoalTrajectoryCard({
  item,
  totalGoalMinutes,
  onPress,
}: {
  item: GoalProgressItem;
  totalGoalMinutes: number;
  onPress: () => void;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const share = totalGoalMinutes > 0 ? item.workMinutes / totalGoalMinutes : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.goal.title}. ${t("Open track")}`}
      onPress={onPress}
      testID={`progress-goal-${item.goal.id}`}
      style={[
        styles.goalCard,
        {
          backgroundColor: theme.colors.backgroundElevated,
          borderColor: theme.colors.separator,
          borderRadius: theme.radius.xl,
        },
      ]}
    >
      <View style={styles.goalCardHeader}>
        <View style={[styles.goalMark, { backgroundColor: theme.colors.accentFaint }]}>
          <Ionicons name="flag-outline" size={20} color={theme.colors.accentPrimary} />
        </View>
        <View style={styles.goalInfo}>
          <ThemedText variant="title" numberOfLines={2}>{item.goal.title}</ThemedText>
          {item.goal.description ? (
            <ThemedText variant="small" color="textTertiary" numberOfLines={2}>
              {item.goal.description}
            </ThemedText>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
      </View>

      <View style={[styles.goalMetrics, { borderTopColor: theme.colors.separator }]}>
        <View style={styles.goalMetricPrimary}>
          <ThemedText variant="metric" color="accentPrimary">{formatMinutes(item.weekMinutes)}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("Focused this week")}</ThemedText>
        </View>
        <View style={styles.goalMetric}>
          <ThemedText variant="subtitle" testID={`goal-effort-${item.goal.id}`}>{formatMinutes(item.workMinutes)}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">{t("3-month effort")}</ThemedText>
        </View>
      </View>
      <ProgressRail
        ratio={share}
        color="accentPrimary"
        testID={`goal-rail-${item.goal.id}`}
      />
      <ThemedText variant="caption" color="textTertiary">
        {item.workMinutes > 0
          ? t("{{0}}% of focus in tracks · {{1}} sessions · {{2}} tasks", Math.round(share * 100), item.sessions, item.tasksCompleted)
          : t("No linked effort yet")}
      </ThemedText>
    </Pressable>
  );
}

function MilestoneRow({ session }: { session: WorkSessionListItemDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const date = new Date(session.startedAt).toLocaleDateString(currentLocaleTag(), {
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={[styles.milestone, { borderLeftColor: theme.colors.accentPrimary }]}>
      <ThemedText variant="body">{session.resultNote}</ThemedText>
      <ThemedText variant="caption" color="textTertiary">
        {[session.goalTitle, date, formatMinutes(session.durationMinutes ?? 0)].filter(Boolean).join(' · ')}
      </ThemedText>
    </View>
  );
}

export function ProgressScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const [range, setRange] = useState<HistoryRangeParam>('THREE_MONTHS');
  const [selectedDay, setSelectedDay] = useState<HeatmapDayDto | null>(null);
  const router = useRouter();
  const theme = useTheme();
  const momentum = useMomentum();
  const history = useHistory(range);
  const heatmap = useHeatmap();
  const goals = useGoals();
  const weekly = useWeeklyReport();
  const sessions = useSessions(50);

  if (momentum.isPending || history.isPending || heatmap.isPending || goals.isPending || weekly.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const error = momentum.error ?? history.error ?? heatmap.error ?? goals.error ?? weekly.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? errorMessage(error) : t("Request failed")}
          onRetry={() => {
            void momentum.refetch();
            void history.refetch();
            void heatmap.refetch();
            void goals.refetch();
            void weekly.refetch();
          }}
        />
      </Screen>
    );
  }

  const historyData = history.data;
  const heatmapData = heatmap.data;
  const momentumData = momentum.data;
  const goalData = goals.data;
  const weeklyData = weekly.data;

  if (!historyData || !heatmapData || !momentumData || !goalData || !weeklyData) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const baselineDelta =
    historyData.baseline.nowAvgMinutes - historyData.baseline.thenAvgMinutes;
  const hasHistory =
    historyData.workMinutes > 0 ||
    historyData.sessions > 0 ||
    historyData.tasksCompleted > 0 ||
    historyData.habitsLogged > 0 ||
    heatmapData.days.some((day) => day.workMinutes > 0 || (day.momentumScore ?? 0) > 0);
  const activeGoals = goalData.filter((goal) => goal.status !== 'ARCHIVED');
  const goalProgress: GoalProgressItem[] = activeGoals.map((goal) => {
    const historyForGoal = historyData.byArea.filter((area) => area.goalId === goal.id);
    const weekForGoal = weeklyData.byArea.filter((area) => area.goalId === goal.id);
    return {
      goal,
      workMinutes: historyForGoal.reduce((sum, area) => sum + area.workMinutes, 0),
      sessions: historyForGoal.reduce((sum, area) => sum + area.sessions, 0),
      tasksCompleted: historyForGoal.reduce((sum, area) => sum + area.tasksCompleted, 0),
      weekMinutes: weekForGoal.reduce((sum, area) => sum + area.workMinutes, 0),
    };
  }).sort((left, right) => right.weekMinutes - left.weekMinutes || right.workMinutes - left.workMinutes);
  const totalGoalMinutes = goalProgress.reduce((sum, item) => sum + item.workMinutes, 0);
  const milestones = (sessions.data ?? [])
    .filter((session) => session.status === 'COMPLETED' && session.goalId && session.resultNote?.trim())
    .slice(0, 5);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <ThemedText variant="section" color="accentPrimary">{t("Progress")}</ThemedText>
            <ThemedText variant="feature">{t("What you have built")}</ThemedText>
            <ThemedText variant="small" color="textTertiary">{t("Accumulated effort and track trajectories.")}</ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Settings")}
            onPress={() => router.push('/profile')}
            testID="open-profile"
            style={[styles.settingsButton, { borderColor: theme.colors.separator, borderRadius: theme.radius.full }]}
          >
            <Ionicons name="person-outline" size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {hasHistory ? <View style={styles.rangeRow}>
          {RANGES.map((option) => (
            <Button
              key={option.value}
              title={t(option.label)}
              size="sm"
              variant={range === option.value ? 'secondary' : 'ghost'}
              onPress={() => setRange(option.value)}
              testID={`range-${option.value}`}
            />
          ))}
        </View> : null}

        {hasHistory ? <View
          style={[
            styles.effortHero,
            {
              backgroundColor: theme.colors.accentFaint,
              borderColor: theme.colors.accentBorder,
              borderRadius: theme.radius.xl,
            },
          ]}>
          <SectionHeading>{t("Accumulated in this period")}</SectionHeading>
          <ThemedText variant="hero" testID="total-effort">
            {formatMinutes(historyData.workMinutes)}
          </ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {[
              countOf(historyData.sessions, 'session'),
              countOf(historyData.tasksCompleted, 'task'),
              countOf(historyData.habitsLogged, 'checkIn'),
              countOf(historyData.resultsRecorded, 'result'),
            ].join(' · ')}
          </ThemedText>
          <EffortRhythm days={heatmapData.days} />
          {/* Before / after only means something once the first half of the period has work. */}
          {baselineDelta !== 0 && historyData.baseline.thenAvgMinutes > 0 ? (
            <ThemedText variant="caption" color="textTertiary">
              {t("Average working day, first → second half of the period: {{0}} → {{1}}", formatMinutes(historyData.baseline.thenAvgMinutes), formatMinutes(historyData.baseline.nowAvgMinutes))}
            </ThemedText>
          ) : null}
        </View> : (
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

        <MomentumView
          score={momentumData.score}
          weekChange={momentumData.weekChange}
          streak={momentumData.streak}
          trend7d={momentumData.trend7d}
          mode="compact"
          details={<MomentumBreakdownView breakdown={momentumData.breakdown} />}
        />

        <View style={styles.group}>
          <View style={styles.sectionRow}>
            <SectionHeading>{t("Tracks in progress")}</SectionHeading>
            {goalProgress.length > 0 ? (
              <Button
                title={t("All tracks")}
                variant="ghost"
                size="sm"
                onPress={() => router.push('/goals')}
                testID="open-all-tracks"
              />
            ) : null}
          </View>
          {goalProgress.length > 0 ? goalProgress.map((item) => (
              <GoalTrajectoryCard
                key={item.goal.id}
                item={item}
                totalGoalMinutes={totalGoalMinutes}
                onPress={() => router.push(`/goals?goalId=${item.goal.id}`)}
              />
            )) : (
              <EmptyState
                headline={t("Name the direction you want to build.")}
                body={t("Habits, tasks and every focused session will gather beneath it.")}
                actions={<Button title={t("Create your first track")} onPress={() => router.push('/goals/new')} fullWidth />}
              />
            )}
        </View>

        <View style={styles.group}>
          <SectionHeading>{t("Recent milestones")}</SectionHeading>
          <ThemedText variant="small" color="textTertiary">{t("Recorded results from focus sessions in your tracks.")}</ThemedText>
          {sessions.isPending ? (
            <ThemedText variant="small" color="textTertiary">{t("Loading history…")}</ThemedText>
          ) : sessions.isError ? (
            <ThemedText variant="small" color="textSecondary">{t("Recent results are unavailable.")}</ThemedText>
          ) : milestones.length > 0 ? (
            milestones.map((session) => <MilestoneRow key={session.id} session={session} />)
          ) : (
            <ThemedText variant="small" color="textSecondary">{t("Complete a focus session in a track and record a result to create your first milestone.")}</ThemedText>
          )}
        </View>

        {hasHistory ? <Divider /> : null}

        {hasHistory ? <View style={styles.group}>
          <SectionHeading>{t("Contribution history")}</SectionHeading>
          <ContributionGraph
            days={heatmapData.days}
            selected={selectedDay}
            onSelect={setSelectedDay}
          />
        </View> : null}

        <Button
          title={t("Session history")}
          variant="ghost"
          size="sm"
          onPress={() => router.push('/progress/history')}
          testID="open-history"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 24,
    paddingBottom: 48,
  },
  header: { flex: 1, gap: 3 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settingsButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  group: {
    gap: 10,
  },
  effortHero: { gap: 12, padding: 20, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rhythm: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 60,
    paddingTop: 8,
  },
  rhythmCol: {
    flex: 1,
    alignItems: 'stretch',
    justifyContent: 'flex-end',
  },
  rhythmBar: {
    alignSelf: 'stretch',
  },
  goalCard: { gap: 14, padding: 18, borderWidth: StyleSheet.hairlineWidth },
  goalCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalMark: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  goalInfo: {
    flex: 1,
    gap: 2,
  },
  goalMetrics: { flexDirection: 'row', alignItems: 'flex-end', gap: 20, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  goalMetricPrimary: { flex: 1, gap: 1 },
  goalMetric: { alignItems: 'flex-end', gap: 1 },
  milestone: { gap: 4, paddingLeft: 14, paddingVertical: 5, borderLeftWidth: 2 },
});
