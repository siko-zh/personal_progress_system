import { t, useTranslation, countOf, systemMessage, errorMessage, currentLocaleTag, formatMinutes as formatMinutesLabel } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused, useRouter, type Href } from 'expo-router';

import { Button } from '@/components/ui/button';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import {
  DayBar,
  EmptyState,
  HabitTile,
  MomentumCard,
  NowCard,
  PlanRow,
  SectionHeader,
  StreakHint,
  TrackTag,
} from '@/components/design';
import { useAiAssistantAvailable } from '@/features/ai/availability';
import { useTrackStreaks } from '@/features/goals/use-goals';
import { useRecoveryPlan, useRecoveryStatus } from '@/features/recovery/use-recovery';
import { MomentumBreakdownView } from '@/features/progress/momentum-breakdown';
import { trackMinutesOfPlan } from '@/features/today/track-minutes';
import { TodayPlanningActions } from '@/features/planning/today-planning-actions';
import { cardSurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { formatElapsed, formatElapsedAsDuration, useElapsedSeconds } from '@/lib/elapsed';
import { hapticCommit, hapticSuccess } from '@/lib/haptics';
import { useNowMs } from '@/lib/now';
import { selectAtRiskTrackStreaks } from '@/local-data/progress/track-streak';
import { useLogHabitEntry, useUndoHabitEntry } from '@/features/habits/use-habits';
import { useProfile } from '@/features/profile/use-profile';
import { chooseNow } from './day-plan';
import { habitProgressLabel, habitProgressParts } from './habit-progress';
import { MissedActionsSection } from './missed-actions-section';
import {
  useStartSession,
  useTodayDashboard,
  type StartSessionTarget,
} from './use-today';
import type { TrackColorKey } from '@/local-data/track-colors';
import type { ActiveSessionDto, PlanItemDto, TaskDto, TodayHabitDto } from './types';

/** The running session as Today's one primary action, with its focus time ticking. */
function RunningSessionCard({
  session,
  completeParams,
  track,
  time,
}: {
  session: NonNullable<ActiveSessionDto>;
  completeParams: string;
  track?: TaskTrack;
  /** Start time when the card sits in the plan grid. */
  time?: string;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const paused = Boolean(session.pausedAt);
  const segmentSeconds = useElapsedSeconds(session.phaseStartedAt ?? session.startedAt);
  // Same count as the timer screen: breaks and pauses are not focus time.
  const focused =
    (session.focusedSeconds ?? 0) +
    (!paused && (session.currentPhase ?? 'FOCUS') === 'FOCUS' ? segmentSeconds : 0);
  return (
    <NowCard
      eyebrow={t("In progress")}
      title={session.title ?? session.habitTitle ?? session.taskTitle ?? t("Session")}
      track={track ? { name: track.title, color: track.color } : null}
      contribution={session.goalTitle && !track ? `→ ${session.goalTitle}` : null}
      onContributionPress={
        session.goalId ? () => router.push(`/goals?goalId=${session.goalId}` as Href) : undefined
      }
      meta={paused ? t("Paused · {{0}}", formatElapsed(focused)) : t("Recording effort · {{0}}", formatElapsed(focused))}
      action={{ title: t("Open focus"), onPress: () => router.push('/session'), testID: 'open-session-timer', play: true }}
      secondaryAction={{
        title: t("Finish & record result"),
        onPress: () => {
          const params = new URLSearchParams(completeParams);
          params.set('durationLabel', formatElapsedAsDuration(focused));
          params.set('focusedMinutes', String(Math.min(1440, Math.max(1, Math.floor(focused / 60)))));
          router.push(`/complete?${params.toString()}`);
        },
        testID: 'stop-session',
      }}
      time={time}
      style={time ? styles.nowInPlan : undefined}
      testID="session-goal-block"
    />
  );
}

function greeting(name?: string | null): string {
  const base = timeOfDayGreeting();
  return name?.trim() ? `${base}, ${name.trim()}` : base;
}

function timeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return t("Good night");
  if (hour < 12) return t("Good morning");
  if (hour < 18) return t("Good afternoon");
  return t("Good evening");
}

function todayLabel(): string {
  return new Date().toLocaleDateString(currentLocaleTag(), {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return `${date.getHours().toString().padStart(2, '0')}:${date
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
}

function formatMinutes(minutes: number | null): string | null {
  if (minutes == null) return null;
  if (minutes < 60) return t("{{0}}m", minutes);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? t("{{0}}h", hours) : t("{{0}}h {{1}}m", hours, rest);
}

function taskMeta(task: TaskDto): string | null {
  const start = formatTime(task.scheduledStart);
  const end = formatTime(task.scheduledEnd);
  const estimate = formatMinutes(task.estimatedMinutes);
  const when = start && end ? `${start}–${end}` : start;
  const parts = [when, estimate].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function habitRatio(habit: TodayHabitDto): number {
  const target = habit.normalTarget ?? habit.minimumTarget;
  if (target == null || target <= 0) return habit.todayValue > 0 ? 1 : 0;
  return habit.todayValue / target;
}

/** Counts are recorded by marking them; time is recorded by focus sessions. */
function habitCanDone(habit: TodayHabitDto): boolean {
  if (habit.entryStatus != null || habit.normalTarget == null) return false;
  if (habit.measurementType === 'COUNT') return true;
  return habit.measurementType === 'TIME' && habit.todayValue >= habit.normalTarget;
}

function habitCanMinimum(habit: TodayHabitDto): boolean {
  if (habit.entryStatus != null || habit.minimumTarget == null) return false;
  if (habit.measurementType === 'COUNT') return true;
  return (
    habit.measurementType === 'TIME' &&
    habit.todayValue >= habit.minimumTarget &&
    !habitCanDone(habit)
  );
}

const progressLine = habitProgressLabel;

/** Tiles shown before «Ещё N». */
const TILE_LIMIT = 4;

type QuickAction = {
  key: 'start' | 'done' | 'minimum' | 'skip';
  title: string;
  onPress: () => void;
  loading?: boolean;
};

/** Start, Done, Minimum and Skip for a habit tile, opened by a long press. */
function HabitQuickActions({
  habit,
  actions,
  onClose,
}: {
  habit: TodayHabitDto;
  actions: QuickAction[];
  onClose: () => void;
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const theme = useTheme();
  return (
    <View
      testID={`habit-actions-${habit.id}`}
      style={[
        styles.quickActions,
        cardSurface(theme),
      ]}>
      <ThemedText variant="label" numberOfLines={1}>{habit.title}</ThemedText>
      <View style={styles.quickButtons}>
        {actions.map((action) => (
          <Button
            key={action.key}
            title={action.title}
            variant={action.key === 'skip' ? 'ghost' : 'secondary'}
            size="sm"
            loading={action.loading}
            onPress={() => {
              onClose();
              action.onPress();
            }}
            testID={`habit-${action.key}-${habit.id}`}
          />
        ))}
        <Button title={t('Close')} variant="ghost" size="sm" onPress={onClose} testID={`habit-actions-close-${habit.id}`} />
      </View>
    </View>
  );
}

type TaskTrack = { title: string; color: TrackColorKey } | undefined;

/** «Английский · 20 мин», «Spring Boot · минимум 15 мин»: a habit block carries its amount. */
function planTitle(item: PlanItemDto): string {
  if (item.habitId === null) return item.title;
  const amount =
    item.state === 'minimum' && item.minimumMinutes !== null
      ? t('minimum {{0}}', formatMinutesLabel(item.minimumMinutes))
      : item.minutes
        ? formatMinutesLabel(item.minutes)
        : null;
  return amount ? `${item.title} · ${amount}` : item.title;
}

/** «45 мин · задача из трека»: the length and what kind of block it is. */
function planMeta(item: PlanItemDto, track: boolean): string {
  const length = formatMinutesLabel(Math.round((Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60_000));
  if (item.habitId !== null) return t('{{0}} · habit', length);
  return track ? t('{{0}} · task from a track', length) : t('{{0}} · task', length);
}

function planStateLabel(item: PlanItemDto): string {
  return item.state === 'done' ? t('Done') : item.state === 'minimum' ? t('Minimum kept') : t('Not done yet');
}

function NeedsTimeRow({ task, track, onFindTime }: { task: TaskDto; track?: TaskTrack; onFindTime: () => void }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const theme = useTheme();

  return (
    <View
      style={[
        styles.needsTimeCard,
        cardSurface(theme),
      ]}
      testID={`needs-time-${task.id}`}>
      <View style={styles.taskInfo}>
        <ThemedText variant="body" numberOfLines={2}>{task.title}</ThemedText>
        <View style={styles.needsTimeMeta}>
          {task.estimatedMinutes ? (
            <ThemedText variant="caption" color="textTertiary">
              {formatMinutes(task.estimatedMinutes)}
            </ThemedText>
          ) : null}
          {track ? <TrackTag name={track.title} color={track.color} /> : null}
        </View>
      </View>
      <Button
        title={t('Find time')}
        variant="secondary"
        size="sm"
        onPress={onFindTime}
        testID={`find-time-${task.id}`}
      />
    </View>
  );
}

function CompletedTaskRow({ task, track }: { task: TaskDto; track?: TaskTrack }) {
  const theme = useTheme();

  return (
    <View style={styles.completedRow} testID={`completed-task-${task.id}`}>
      <Ionicons name="checkmark-circle" size={20} color={theme.colors.statusSuccess} />
      <View style={styles.taskInfo}>
        <ThemedText variant="body" color="textSecondary" style={styles.completedTitle}>
          {task.title}
        </ThemedText>
        {taskMeta(task) ? (
          <ThemedText variant="caption" color="textTertiary">{taskMeta(task)}</ThemedText>
        ) : null}
        {track ? <TrackTag name={track.title} color={track.color} /> : null}
      </View>
    </View>
  );
}

export function TodayScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const aiAvailable = useAiAssistantAvailable();
  // Tabs stay mounted: only the visible Today rereads when a block's time passes.
  const focused = useIsFocused();
  const dashboard = useTodayDashboard({ live: focused });
  const profile = useProfile();
  const trackStreaks = useTrackStreaks();
  const startSession = useStartSession();
  const logEntry = useLogHabitEntry();
  const undoEntry = useUndoHabitEntry();
  const recoveryStatus = useRecoveryStatus();
  const recoveryPlan = useRecoveryPlan();
  const router = useRouter();
  const theme = useTheme();
  // Ticks with the clock so Now and Next move on without a reload.
  const nowMs = useNowMs(dashboard.data?.now, dashboard.dataUpdatedAt);
  const [startError, setStartError] = useState<string | null>(null);
  const [menuHabitId, setMenuHabitId] = useState<string | null>(null);
  const [showAllTiles, setShowAllTiles] = useState(false);
  // `date:habitId` marked here in this session: its new plan row celebrates.
  const [marked, setMarked] = useState<readonly string[]>([]);
  const hasSession = Boolean(dashboard.data?.activeSession);
  // A start error is stale once the running session ends (state reset during render, not in an effect).
  const [hadSession, setHadSession] = useState(hasSession);
  if (hadSession !== hasSession) {
    setHadSession(hasSession);
    if (!hasSession) setStartError(null);
  }

  if (dashboard.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  if (dashboard.isError) {
    return (
      <Screen>
        <ErrorView
          message={dashboard.error instanceof Error ? errorMessage(dashboard.error) : t("Request failed")}
          onRetry={() => void dashboard.refetch()}
        />
      </Screen>
    );
  }

  const data = dashboard.data;
  const session = data.activeSession;
  const habits = data.todayHabits ?? [];
  const openHabits = habits.filter((habit) => habit.entryStatus == null);
  const trackOf = (task: TaskDto): TaskTrack => (task.goalId ? data.tracks[task.goalId] : undefined);
  const missedTasks = data.missedTasks ?? [];
  const missedIds = new Set(missedTasks.map((item) => item.task.id));
  const plan = data.plan ?? [];
  const planIds = new Set(plan.map((item) => item.taskId));
  // Completed work outside the plan (no time of its own) keeps its list.
  const completedTasks = data.todayTasks.filter((task) => task.status === 'COMPLETED' && !planIds.has(task.id));
  // A task already under way keeps its place even when it was planned for another day.
  const anytimeTasks = data.todayTasks.filter(
    (task) =>
      task.status !== 'COMPLETED' &&
      task.status !== 'SKIPPED' &&
      !missedIds.has(task.id) &&
      !planIds.has(task.id) &&
      (task.scheduledStart === null || task.status === 'IN_PROGRESS'),
  );
  // A habit with a block in the plan or today's missed banner is not also offered as Now;
  // a block missed on an earlier day does not take today's place.
  const plannedHabitIds = new Set(
    [
      ...plan.map((item) => item.habitId),
      ...missedTasks.filter((item) => item.planned.date === data.date).map((item) => item.task.habitId),
    ].filter(
      (id): id is string => id !== null,
    ),
  );
  const freeOpenHabits = openHabits.filter((habit) => !plannedHabitIds.has(habit.id));
  // After a break the first open recovery step leads, at its minimum (spec §7.2).
  const recoveryStep = !session && recoveryStatus.data?.active
    ? (recoveryPlan.data?.items ?? []).find((item) => freeOpenHabits.some((habit) => habit.id === item.habitId)) ?? null
    : null;
  const recoveryHabit = recoveryStep ? (freeOpenHabits.find((habit) => habit.id === recoveryStep.habitId) ?? null) : null;
  const choice = chooseNow({
    hasSession: Boolean(session),
    recoveryHabit,
    plan,
    nowMs,
    anytimeTask: anytimeTasks[0] ?? null,
    openHabit: freeOpenHabits[0] ?? null,
  });
  // The running session takes the place of its own block in the plan.
  const sessionPlan = plan.filter((item) => !item.synthetic);
  const sessionItem = session
    ? (sessionPlan.find((item) => item.state === 'open' && (item.taskId === session.taskId || (item.habitId !== null && item.habitId === session.habitId))) ??
      sessionPlan.find((item) => item.taskId === session.taskId || (item.habitId !== null && item.habitId === session.habitId)) ??
      null)
    : null;
  const focusTask = choice?.kind === 'anytime' ? choice.task : null;
  const focusHabit = choice?.kind === 'recovery' || choice?.kind === 'habit' ? choice.habit : null;
  const planFocus = choice?.kind === 'now' || choice?.kind === 'next' ? choice : null;
  // Habits without a block: a block, a missed block or the Now card already show the rest; done work is a plan row.
  // A running session already shows its habit in its own card.
  const tileHabits = habits.filter(
    (habit) => !plannedHabitIds.has(habit.id) && habit.id !== focusHabit?.id && habit.id !== session?.habitId,
  );
  const visibleTiles = showAllTiles ? tileHabits : tileHabits.slice(0, TILE_LIMIT);
  const hiddenTiles = tileHabits.length - visibleTiles.length;
  const tileRows = Array.from({ length: Math.ceil(visibleTiles.length / 2) }, (_, row) =>
    visibleTiles.slice(row * 2, row * 2 + 2),
  );
  const menuHabit = tileHabits.find((habit) => habit.id === menuHabitId) ?? null;
  const needsTimeTasks = anytimeTasks.filter((task) => task.id !== focusTask?.id && task.id !== session?.taskId);
  const atRiskTracks = selectAtRiskTrackStreaks(data.activeGoals, trackStreaks.data);
  const primaryAtRisk = atRiskTracks[0] ?? null;
  const openTrackSlotPicker = (goalId: string) => {
    const schedulableHabit = freeOpenHabits.find(
      (habit) =>
        habit.goalId === goalId &&
        habit.measurementType !== 'BOOLEAN' &&
        habit.measurementType !== 'OPTIONAL_RESULT',
    );
    if (schedulableHabit) {
      router.push({
        pathname: '/planner/schedule',
        params: { habitId: schedulableHabit.id, date: data.date },
      } as unknown as Href);
      return;
    }
    const schedulableTask = anytimeTasks.find((task) => task.goalId === goalId);
    if (schedulableTask) {
      router.push({
        pathname: '/planner/schedule',
        params: { taskId: schedulableTask.id, date: data.date },
      } as unknown as Href);
      return;
    }
    router.push(`/goals?goalId=${goalId}` as Href);
  };
  const streakHintElement = primaryAtRisk ? (
    <StreakHint
      trackName={primaryAtRisk.title}
      daysLeft={primaryAtRisk.currentWeek.daysLeft}
      needed={primaryAtRisk.currentWeek.remainingNeeded}
      hasFreeze={primaryAtRisk.streak.freezesHeld > 0}
      canSaveWithWork={primaryAtRisk.currentWeek.canSaveWithWork}
      moreCount={Math.max(0, atRiskTracks.length - 1)}
      onFindTime={() => openTrackSlotPicker(primaryAtRisk.goalId)}
      onViewAll={() => router.push('/goals')}
    />
  ) : null;
  const isEmptySystem =
    habits.length === 0 && data.todayTasks.length === 0 && missedTasks.length === 0 && !session;
  // A goal without actions (e.g. the onboarding direction) needs its first habit, not another goal.
  const firstGoal = isEmptySystem ? (data.activeGoals[0] ?? null) : null;
  const hasFocal = choice !== null;

  const onStart = (target: StartSessionTarget) => {
    // One session at a time: while one runs, every start leads back to it.
    if (session) {
      router.push('/session');
      return;
    }
    void hapticCommit();
    setStartError(null);
    startSession.mutate(target, {
      onSuccess: () => {
        setStartError(null);
        router.push('/session');
      },
      onError: (error) => setStartError(error instanceof Error ? errorMessage(error) : t('Request failed')),
    });
  };

  const onStartHabit = (habitId: string) => onStart({ habitId });

  const onMarkDone = (habit: TodayHabitDto) => {
    void hapticCommit();
    // Before the write: the row can appear before the mutation's callbacks run.
    setMarked((keys) => [...keys, `${data.date}:${habit.id}`]);
    const isBoolean =
      habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT';
    logEntry.mutate(
      {
        habitId: habit.id,
        localDate: data.date,
        status: 'DONE',
        ...(isBoolean
          ? {}
          : { value: Math.max(habit.todayValue, habit.normalTarget ?? habit.todayValue) }),
      },
      { onSuccess: () => void hapticSuccess() },
    );
  };

  const onMarkMinimum = (habit: TodayHabitDto) => {
    void hapticCommit();
    logEntry.mutate(
      {
        habitId: habit.id,
        localDate: data.date,
        status: 'MINIMUM',
        value: Math.max(habit.todayValue, habit.minimumTarget ?? habit.todayValue),
      },
      { onSuccess: () => void hapticSuccess() },
    );
  };

  const onSkipHabit = (habitId: string) => {
    void hapticCommit();
    logEntry.mutate(
      {
        habitId,
        localDate: data.date,
        status: 'SKIPPED',
      },
      { onSuccess: () => void hapticSuccess() },
    );
  };

  const onUndoSkip = (habitId: string) => {
    void hapticCommit();
    undoEntry.mutate({ habitId, localDate: data.date });
  };

  const quickActions = (habit: TodayHabitDto): QuickAction[] => {
    const isBoolean = habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT';
    return [
      isBoolean || habitCanDone(habit)
        ? { key: 'done', title: t('Mark done'), onPress: () => onMarkDone(habit), loading: logEntry.isPending }
        : { key: 'start', title: t('Start'), onPress: () => onStartHabit(habit.id), loading: startSession.isPending },
      ...(habitCanMinimum(habit)
        ? [{ key: 'minimum', title: t('Minimum'), onPress: () => onMarkMinimum(habit), loading: logEntry.isPending } as const]
        : []),
      {
        key: 'skip',
        title: t('Skip'),
        onPress: () => (isBoolean ? onSkipHabit(habit.id) : router.push(`/habits/${habit.id}/skip`)),
      },
    ];
  };

  const completeParams = session
    ? (() => {
        const params = new URLSearchParams({ sessionId: session.id });
        if (session.taskId) params.set('taskId', session.taskId);
        if (session.habitTitle) params.set('habitTitle', session.habitTitle);
        if (session.taskTitle) params.set('taskTitle', session.taskTitle);
        if (session.title) params.set('sessionTitle', session.title);
        if (session.goalTitle) params.set('goalTitle', session.goalTitle);
        return params.toString();
      })()
    : '';

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <ThemedText variant="micro" color="accentPrimary">{t("Today")}</ThemedText>
            <ThemedText variant="title">{greeting(profile.data?.displayName)}</ThemedText>
            <ThemedText variant="small" color="textTertiary">
              {todayLabel()} {t("· keep building what matters")}</ThemedText>
          </View>
          {aiAvailable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Assistant')}
              onPress={() => router.push('/assistant' as Href)}
              style={({ pressed }) => [
                styles.profileButton,
                { backgroundColor: theme.colors.accentFaint, borderColor: theme.colors.accentBorder },
                pressed && styles.profilePressed,
              ]}
              testID="open-assistant">
              <Ionicons name="sparkles-outline" size={22} color={theme.colors.accentPrimary} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Profile')}
            onPress={() => router.push('/profile')}
            style={({ pressed }) => [
              styles.profileButton,
              {
                backgroundColor: theme.colors.backgroundElevated,
                borderColor: theme.colors.separator,
              },
              pressed && styles.profilePressed,
            ]}
            testID="open-profile">
            <Ionicons name="person-outline" size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        <MomentumCard
          score={data.momentum.score}
          weekChange={data.momentum.weekChange}
          activeDays={data.momentum.breakdown.activeDaysLast7}
          tracks={trackMinutesOfPlan(data.plan)}
          details={<MomentumBreakdownView breakdown={data.momentum.breakdown} />}
          testID="today-momentum"
        />

        {startError ? (
          <ThemedText variant="small" color="statusError" accessibilityLiveRegion="polite" testID="today-start-error">
            {startError}
          </ThemedText>
        ) : null}

        {session && !sessionItem ? (
          <RunningSessionCard
            session={session}
            completeParams={completeParams}
            track={session.goalId ? data.tracks[session.goalId] : undefined}
          />
        ) : null}

        {focusTask ? (
          <NowCard
            eyebrow={t('Now')}
            title={focusTask.title}
            meta={taskMeta(focusTask)}
            action={{
              title: t("Start focus"),
              onPress: () => onStart({ taskId: focusTask.id }),
              loading: startSession.isPending,
              testID: 'current-action',
              play: true,
            }}
            secondaryAction={{
              title: t('Find time'),
              onPress: () =>
                router.push({
                  pathname: '/planner/schedule',
                  params: { taskId: focusTask.id, date: data.date },
                } as unknown as Href),
              testID: `find-time-${focusTask.id}`,
            }}
          />
        ) : null}

        {focusHabit ? (
          <NowCard
            testID="today-now-habit"
            eyebrow={recoveryStep ? t("Recovery") : t("Now")}
            title={focusHabit.title}
            contribution={focusHabit.goalTitle ? `→ ${focusHabit.goalTitle}` : null}
            onContributionPress={
              focusHabit.goalId ? () => router.push(`/goals?goalId=${focusHabit.goalId}` as Href) : undefined
            }
            meta={recoveryStep ? t("Your history stays intact.") : progressLine(focusHabit)}
            action={
              recoveryStep
                ? {
                    title: t("Do the minimum · {{0}} min", recoveryStep.minutes),
                    onPress: () => onStart({ habitId: focusHabit.id, plannedMinutes: recoveryStep.minutes }),
                    loading: startSession.isPending,
                    testID: 'current-action',
                    play: true,
                  }
                : focusHabit.measurementType === 'BOOLEAN' ||
                    focusHabit.measurementType === 'OPTIONAL_RESULT' ||
                    habitCanDone(focusHabit)
                  ? {
                      title: t("Mark done"),
                      onPress: () => onMarkDone(focusHabit),
                      loading: logEntry.isPending,
                      testID: `habit-done-${focusHabit.id}`,
                    }
                  : {
                      title: t("Start focus"),
                      onPress: () => onStart({ habitId: focusHabit.id }),
                      loading: startSession.isPending,
                      testID: 'current-action',
                      play: true,
                    }
            }
            secondaryAction={{
              title: habitCanMinimum(focusHabit) ? t("Mark minimum") : t("Skip for today"),
              onPress: () =>
                habitCanMinimum(focusHabit)
                  ? onMarkMinimum(focusHabit)
                  : focusHabit.measurementType === 'BOOLEAN' ||
                      focusHabit.measurementType === 'OPTIONAL_RESULT'
                    ? onSkipHabit(focusHabit.id)
                    : router.push(`/habits/${focusHabit.id}/skip`),
              testID: 'current-action-secondary',
            }}
          />
        ) : null}

        {plan.length > 0 || missedTasks.length > 0 || streakHintElement !== null ? (
          <View style={styles.group}>
            {plan.length > 0 ? (
              <View testID="today-plan" style={styles.planHead}>
                <SectionHeader
                  title={t('Plan for today')}
                  meta={t('{{0}} of {{1}} completed', data.planDone, data.planTotal)}
                />
                <DayBar done={data.planDone} total={data.planTotal} complete={data.planComplete} date={data.date} focused={focused} />
              </View>
            ) : null}

            <MissedActionsSection
              items={missedTasks}
              today={data.date}
              onStart={onStart}
              starting={startSession.isPending}
            />

            {streakHintElement}

            {plan.length > 0 ? (
              <View testID="today-plan-grid">
                {plan.map((item) => {
                  const track = item.trackTitle && item.trackColor ? { name: item.trackTitle, color: item.trackColor } : null;
                  if (item === sessionItem && session) {
                    return (
                      <RunningSessionCard
                        key={item.taskId}
                        session={session}
                        completeParams={completeParams}
                        track={session.goalId ? data.tracks[session.goalId] : undefined}
                        time={item.startLabel}
                      />
                    );
                  }
                  if (planFocus && item.taskId === planFocus.item.taskId) {
                    return (
                      <NowCard
                        key={item.taskId}
                        testID="today-now-task"
                        time={item.startLabel}
                        style={styles.nowInPlan}
                        eyebrow={
                          planFocus.kind === 'now'
                            ? t('Now · until {{0}}', item.endLabel)
                            : t('In {{0}}', formatMinutesLabel(planFocus.minutes))
                        }
                        title={item.title}
                        meta={planMeta(item, track !== null)}
                        track={track}
                        action={{
                          title: t('Start focus'),
                          onPress: () => onStart({ taskId: item.taskId }),
                          loading: startSession.isPending,
                          testID: 'current-action',
                          play: true,
                        }}
                      />
                    );
                  }
                  return (
                    <PlanRow
                      key={item.taskId}
                      testID={`plan-row-${item.taskId}`}
                      time={item.startLabel}
                      title={planTitle(item)}
                      state={item.state}
                      stateLabel={planStateLabel(item)}
                      hint={item.synthetic ? undefined : session ? t('Opens the running focus') : t('Starts focus')}
                      track={track}
                      celebrate={marked.includes(`${data.date}:${item.habitId}`)}
                      // One session at a time: while one runs, a row leads back to it.
                      onPress={
                        item.state === 'done' || item.synthetic
                          ? undefined
                          : session
                            ? () => router.push('/session')
                            : () => onStart({ taskId: item.taskId })
                      }
                    />
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        {tileHabits.length > 0 || needsTimeTasks.length > 0 ? (
          <View style={styles.group} testID="today-untimed">
            <SectionHeader
              title={t('Without a time in the plan')}
              meta={
                needsTimeTasks.length > 0
                  ? t('Without time: {{0}}', tileHabits.length + needsTimeTasks.length)
                  : countOf(tileHabits.length, 'habit')
              }
            />
            {tileRows.length > 0 ? (
              <View style={styles.tileGrid} testID="today-habit-tiles">
                {tileRows.map((row) => (
                  <View key={row[0].id} style={styles.tileRow}>
                    {row.map((habit) => {
                      const skipped = habit.entryStatus === 'SKIPPED';
                      const isBoolean = habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT';
                      const parts = habitProgressParts(habit);
                      const actions = skipped ? [] : quickActions(habit);
                      // Equal cells: the tile's own padding must not widen a lone tile.
                      return (
                        <View key={habit.id} style={styles.tileCell}>
                          <HabitTile
                            testID={`habit-${habit.id}`}
                            name={habit.title}
                            track={habit.goalTitle && habit.goalColor ? { name: habit.goalTitle, color: habit.goalColor } : null}
                            value={isBoolean ? null : parts.value}
                            target={isBoolean ? null : parts.target}
                            ratio={isBoolean ? 0 : habitRatio(habit)}
                            checked={isBoolean && (habit.entryStatus === 'DONE' || habit.entryStatus === 'MINIMUM')}
                            onToggleDone={
                              isBoolean && !skipped
                                ? () =>
                                    habit.entryStatus === 'DONE' || habit.entryStatus === 'MINIMUM'
                                      ? onUndoSkip(habit.id)
                                      : onMarkDone(habit)
                                : undefined
                            }
                            toggleLabel={
                              habit.entryStatus === 'DONE' || habit.entryStatus === 'MINIMUM'
                                ? t('Done')
                                : t('Mark done')
                            }
                            skippedLabel={skipped ? t('Skipped') : null}
                            findTimeLabel={isBoolean ? undefined : t('Find time')}
                            undoSkipLabel={t('Undo skip')}
                            onPress={() => router.push(`/habits/${habit.id}` as Href)}
                            onFindTime={
                              isBoolean
                                ? undefined
                                : () =>
                                    router.push({
                                      pathname: '/planner/schedule',
                                      params: { habitId: habit.id, date: data.date },
                                    } as unknown as Href)
                            }
                            onUndoSkip={() => onUndoSkip(habit.id)}
                            undoSkipTestID={`habit-undo-skip-${habit.id}`}
                            onLongPress={skipped ? undefined : () => setMenuHabitId(habit.id)}
                            accessibilityHint={skipped ? undefined : t('Long press for actions')}
                            accessibilityActions={actions.map((action) => ({ name: action.key, label: action.title }))}
                            onAccessibilityAction={(event) =>
                              actions.find((action) => action.key === event.nativeEvent.actionName)?.onPress()
                            }
                          />
                        </View>
                      );
                    })}
                    {row.length === 1 ? <View style={styles.tileCell} /> : null}
                  </View>
                ))}
              </View>
            ) : null}
            {menuHabit ? (
              <HabitQuickActions habit={menuHabit} actions={quickActions(menuHabit)} onClose={() => setMenuHabitId(null)} />
            ) : null}
            {hiddenTiles > 0 ? (
              <Button
                title={t('{{0}} more', hiddenTiles)}
                variant="quiet"
                size="sm"
                expanded={false}
                onPress={() => setShowAllTiles(true)}
                testID="habit-tiles-more"
              />
            ) : null}
            {needsTimeTasks.length > 0 ? (
              <View style={styles.needsTimeList} testID="needs-time">
                {needsTimeTasks.map((task) => (
                  <NeedsTimeRow
                    key={task.id}
                    task={task}
                    track={trackOf(task)}
                    onFindTime={() =>
                      router.push({
                        pathname: '/planner/schedule',
                        params: { taskId: task.id, date: data.date },
                      } as unknown as Href)
                    }
                  />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {completedTasks.length > 0 ? (
          <View style={styles.group} testID="today-completed">
            <SectionHeader title={t("Completed")} />
            {completedTasks.map((task) => <CompletedTaskRow key={task.id} task={task} track={trackOf(task)} />)}
          </View>
        ) : null}

        {/* empty system */}
        {firstGoal ? (
          <EmptyState
            headline={t("“{{0}}” is waiting for its first step.", firstGoal.title)}
            body={t("Add a habit — a small regular action that moves this track forward.")}
            actions={
              <>
                <Button
                  title={t("Add habit")}
                  onPress={() => router.push(`/habits/new?goalId=${firstGoal.id}` as Href)}
                  testID="empty-goal-add-habit"
                  fullWidth
                />
                <Button
                  title={t("Open track")}
                  variant="quiet"
                  onPress={() => router.push(`/goals?goalId=${firstGoal.id}` as Href)}
                  testID="empty-goal-open"
                  fullWidth
                />
              </>
            }
            testID="today-empty-goal"
          />
        ) : isEmptySystem ? (
          <EmptyState
            headline={t("Build what you want to become.")}
            body={t("Create a track and turn small actions into visible progress.")}
            actions={
              <>
                <Button
                  title={t("Create track")}
                  onPress={() => router.push('/goals/new')}
                  testID="empty-create-goal"
                  fullWidth
                />
                <Button
                  title={t("Add habit")}
                  variant="quiet"
                  onPress={() => router.push('/habits/new')}
                  testID="empty-add-habit"
                  fullWidth
                />
              </>
            }
            testID="today-empty"
          />
        ) : null}

        {!isEmptySystem && !hasFocal && openHabits.length === 0 ? (
          <ThemedText variant="body" color="textSecondary">{t("Nothing else planned for today.")}</ThemedText>
        ) : null}

        <View testID="today-secondary-actions">
          <TodayPlanningActions onLogWork={() => router.push('/log')} />
        </View>

        {/* Capacity needs a few weeks of history; until then it would only say "not yet". */}
        {data.capacity.level === 'UNKNOWN' ? null : (
          <ThemedText variant="caption" color="textTertiary" testID="today-capacity">
            {t("Capacity · {{0}}", systemMessage(data.capacity.note))}
          </ThemedText>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 24,
    paddingBottom: 48,
  },
  header: {
    gap: 3,
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profilePressed: {
    opacity: 0.75,
  },
  group: {
    gap: 10,
  },
  // Above the plan rows, so the salute's particles fall over them.
  planHead: { gap: 10, zIndex: 1 },
  // 11 + the next row's 5, minus the card's 6 px edge, leaves 10 px of air.
  nowInPlan: { marginBottom: 11 },
  tileGrid: { gap: 10 },
  tileRow: { flexDirection: 'row', gap: 10 },
  tileCell: { flex: 1, minWidth: 0, flexDirection: 'row' },
  quickActions: { gap: 10, padding: 12 },
  quickButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  needsTimeList: {
    gap: 10,
  },
  needsTimeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  needsTimeMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  taskInfo: {
    flex: 1,
    gap: 1,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
  },
});
