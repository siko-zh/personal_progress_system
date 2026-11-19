import { t, useTranslation, systemMessage, errorMessage, currentLocaleTag } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Button } from '@/components/ui/button';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import {
  CurrentActionCard,
  EmptyState,
  HabitRow,
  MomentumLine,
  ProgressRail,
  SectionHeader,
  TrackTag,
} from '@/components/design';
import { useAiAssistantAvailable } from '@/features/ai/availability';
import { useRecoveryPlan, useRecoveryStatus } from '@/features/recovery/use-recovery';
import { MomentumBreakdownView } from '@/features/progress/momentum-breakdown';
import { SecondaryActionRow, TodayPlanningActions } from '@/features/planning/today-planning-actions';
import { useTheme } from '@/hooks/use-theme';
import { formatElapsed, useElapsedSeconds } from '@/lib/elapsed';
import { hapticCommit, hapticSuccess } from '@/lib/haptics';
import { useLogHabitEntry, useUndoHabitEntry } from '@/features/habits/use-habits';
import { useProfile } from '@/features/profile/use-profile';
import { habitProgressLabel } from './habit-progress';
import { MissedActionsSection } from './missed-actions-section';
import {
  useStartSession,
  useTodayDashboard,
  type StartSessionTarget,
} from './use-today';
import type { TrackColorKey } from '@/local-data/track-colors';
import type { ActiveSessionDto, TaskDto, TodayHabitDto } from './types';

/** The running session as Today's one primary action, with its focus time ticking. */
function RunningSessionCard({ session, completeParams }: { session: NonNullable<ActiveSessionDto>; completeParams: string }) {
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
    <CurrentActionCard
      eyebrow={t("In progress")}
      title={session.title ?? session.habitTitle ?? session.taskTitle ?? t("Session")}
      contribution={session.goalTitle ? `→ ${session.goalTitle}` : null}
      onContributionPress={
        session.goalId ? () => router.push(`/goals?goalId=${session.goalId}` as Href) : undefined
      }
      meta={paused ? t("Paused · {{0}}", formatElapsed(focused)) : t("Recording effort · {{0}}", formatElapsed(focused))}
      action={
        <Button
          title={t("Continue")}
          onPress={() => router.push('/session')}
          testID="open-session-timer"
          fullWidth
        />
      }
      secondaryAction={
        <Button
          title={t("Finish & record result")}
          variant="quiet"
          size="sm"
          onPress={() => router.push(`/complete?${completeParams}`)}
          testID="stop-session"
        />
      }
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

function habitStatus(habit: TodayHabitDto): 'open' | 'done' | 'minimum' | 'skipped' {
  if (habit.entryStatus === 'DONE') return 'done';
  if (habit.entryStatus === 'MINIMUM') return 'minimum';
  if (habit.entryStatus === 'SKIPPED') return 'skipped';
  return 'open';
}

function habitStatusLabel(habit: TodayHabitDto): string | null {
  switch (habit.entryStatus) {
    case 'DONE':
      return t("Done today");
    case 'MINIMUM':
      return t("Minimum kept the pace");
    case 'SKIPPED':
      return t("Skipped · history intact");
    default:
      return null;
  }
}

/** Quiet secondary list item — never competes with Current Action. */
type TaskTrack = { title: string; color: TrackColorKey } | undefined;

function TaskRow({
  task,
  track,
  onStart,
  starting,
}: {
  task: TaskDto;
  track?: TaskTrack;
  onStart: (target: StartSessionTarget) => void;
  starting: boolean;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const meta = taskMeta(task);

  return (
    <View style={styles.taskRow}>
      <View style={styles.taskInfo}>
        <ThemedText variant="body" numberOfLines={1}>
          {task.title}
        </ThemedText>
        {meta ? (
          <ThemedText variant="caption" color="textTertiary">
            {meta}
          </ThemedText>
        ) : null}
        {track ? <TrackTag name={track.title} color={track.color} /> : null}
      </View>
      <Button
        title={t("Start focus")}
        variant="quiet"
        size="sm"
        onPress={() => onStart({ taskId: task.id })}
        loading={starting}
        testID={`start-task-${task.id}`}
      />
    </View>
  );
}

function NeedsTimeRow({ task, track, onFindTime }: { task: TaskDto; track?: TaskTrack; onFindTime: () => void }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();

  return (
    <View style={styles.taskRow} testID={`needs-time-${task.id}`}>
      <View style={styles.taskInfo}>
        <ThemedText variant="body" numberOfLines={2}>{task.title}</ThemedText>
        {task.estimatedMinutes ? (
          <ThemedText variant="caption" color="textTertiary">
            {formatMinutes(task.estimatedMinutes)}
          </ThemedText>
        ) : null}
        {track ? <TrackTag name={track.title} color={track.color} /> : null}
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

function TodayHabitItem({
  habit,
  onStart,
  onMarkDone,
  onMarkMinimum,
  onSkip,
  onUndoSkip,
  starting,
  marking,
  undoing,
}: {
  habit: TodayHabitDto;
  onStart: (habitId: string) => void;
  onMarkDone: (habit: TodayHabitDto) => void;
  onMarkMinimum: (habit: TodayHabitDto) => void;
  onSkip: (habitId: string) => void;
  onUndoSkip: (habitId: string) => void;
  starting: boolean;
  marking: boolean;
  undoing: boolean;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const canDone = habitCanDone(habit);
  const canMinimum = habitCanMinimum(habit);
  const isBoolean =
    habit.measurementType === 'BOOLEAN' || habit.measurementType === 'OPTIONAL_RESULT';
  const settled = habit.entryStatus != null;

  return (
    <HabitRow
      testID={`habit-${habit.id}`}
      title={habit.title}
      goalTitle={habit.goalTitle}
      goalColor={habit.goalColor}
      progressLabel={progressLine(habit)}
      ratio={isBoolean ? undefined : habitRatio(habit)}
      status={habitStatus(habit)}
      statusLabel={habitStatusLabel(habit)}
      actions={
        settled ? (
          habit.entryStatus === 'SKIPPED' ? (
            <Button
              title={t("Undo skip")}
              variant="quiet"
              size="sm"
              onPress={() => onUndoSkip(habit.id)}
              loading={undoing}
              testID={`habit-undo-skip-${habit.id}`}
            />
          ) : null
        ) : (
          // Direct children of the row's wrapping action line, so narrow screens wrap them.
          <>
            {isBoolean || canDone ? (
              <Button
                title={t("Mark done")}
                size="sm"
                variant="secondary"
                onPress={() => onMarkDone(habit)}
                loading={marking}
                testID={`habit-done-${habit.id}`}
              />
            ) : (
              <Button
                title={t("Start")}
                variant="secondary"
                size="sm"
                onPress={() => onStart(habit.id)}
                loading={starting}
                testID={`habit-start-${habit.id}`}
              />
            )}
            {canMinimum ? (
              <Button
                title={t("Minimum")}
                variant="secondary"
                size="sm"
                onPress={() => onMarkMinimum(habit)}
                loading={marking}
                testID={`habit-minimum-${habit.id}`}
              />
            ) : null}
            <Button
              title={t("Skip")}
              variant="ghost"
              size="sm"
              onPress={() => {
                if (isBoolean) {
                  onSkip(habit.id);
                } else {
                  router.push(`/habits/${habit.id}/skip`);
                }
              }}
              testID={`habit-skip-${habit.id}`}
            />
          </>
        )
      }
    />
  );
}

export function TodayScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const aiAvailable = useAiAssistantAvailable();
  const dashboard = useTodayDashboard();
  const profile = useProfile();
  const startSession = useStartSession();
  const logEntry = useLogHabitEntry();
  const undoEntry = useUndoHabitEntry();
  const recoveryStatus = useRecoveryStatus();
  const recoveryPlan = useRecoveryPlan();
  const router = useRouter();
  const theme = useTheme();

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
  const settledHabits = habits.filter((habit) => habit.entryStatus != null);
  const trackOf = (task: TaskDto): TaskTrack => (task.goalId ? data.tracks[task.goalId] : undefined);
  const missedTasks = data.missedTasks ?? [];
  const missedIds = new Set(missedTasks.map((item) => item.task.id));
  const completedTasks = data.todayTasks.filter((task) => task.status === 'COMPLETED');
  // A missed action waits in its own section; Now/Next/Later are still ahead.
  const openTasks = data.todayTasks.filter(
    (task) => task.status !== 'COMPLETED' && !missedIds.has(task.id),
  );
  const scheduledToday = openTasks
    .filter(
      (task): task is TaskDto & { scheduledStart: string } => task.scheduledStart !== null,
    )
    .sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  const anytimeTasks = openTasks.filter((task) => task.scheduledStart === null);
  // After a break the first open recovery step leads, at its minimum (spec §7.2).
  const recoveryStep = !session && recoveryStatus.data?.active
    ? (recoveryPlan.data?.items ?? []).find((item) => openHabits.some((habit) => habit.id === item.habitId)) ?? null
    : null;
  const recoveryHabit = recoveryStep ? (openHabits.find((habit) => habit.id === recoveryStep.habitId) ?? null) : null;
  const focusTask = !session && !recoveryHabit ? (scheduledToday[0] ?? anytimeTasks[0] ?? null) : null;
  const focusHabit = !session && !focusTask ? (recoveryHabit ?? openHabits[0] ?? null) : null;
  const listedOpenHabits = openHabits.filter((habit) => habit.id !== focusHabit?.id);
  // Later planned work is a plain list; busy and free time live in Calendar.
  const nextTasks = scheduledToday.filter((task) => task.id !== focusTask?.id);
  const needsTimeTasks = anytimeTasks.filter((task) => task.id !== focusTask?.id);
  const isEmptySystem =
    habits.length === 0 && data.todayTasks.length === 0 && missedTasks.length === 0 && !session;
  // A goal without actions (e.g. the onboarding direction) needs its first habit, not another goal.
  const firstGoal = isEmptySystem ? (data.activeGoals[0] ?? null) : null;
  const hasFocal = Boolean(session || focusHabit || focusTask);

  const onStart = (target: StartSessionTarget) => {
    void hapticCommit();
    startSession.mutate(target, { onSuccess: () => router.push('/session') });
  };

  const onStartHabit = (habitId: string) => {
    void hapticCommit();
    startSession.mutate({ habitId }, { onSuccess: () => router.push('/session') });
  };

  const onMarkDone = (habit: TodayHabitDto) => {
    void hapticCommit();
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
      <ScrollView contentContainerStyle={styles.list}>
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

        <MomentumLine
          score={data.momentum.score}
          weekChange={data.momentum.weekChange}
          streak={data.momentum.streak}
          trend7d={data.momentum.trend7d}
          details={<MomentumBreakdownView breakdown={data.momentum.breakdown} />}
          testID="today-momentum"
        />

        {session ? <RunningSessionCard session={session} completeParams={completeParams} /> : null}

        {!session && focusTask ? (
          <CurrentActionCard
            eyebrow={t('Now')}
            title={focusTask.title}
            meta={taskMeta(focusTask)}
            action={
              <Button
                title={t("Start focus")}
                onPress={() => onStart({ taskId: focusTask.id })}
                loading={startSession.isPending}
                testID="current-action"
                fullWidth
              />
            }
            secondaryAction={
              focusTask.scheduledStart === null ? (
                <Button
                  title={t('Find time')}
                  variant="quiet"
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: '/planner/schedule',
                      params: { taskId: focusTask.id, date: data.date },
                    } as unknown as Href)
                  }
                  testID={`find-time-${focusTask.id}`}
                />
              ) : undefined
            }
          />
        ) : null}

        {!session && !focusTask && focusHabit ? (
          <CurrentActionCard
            testID="today-now-habit"
            eyebrow={recoveryStep ? t("Recovery") : t("Now")}
            title={focusHabit.title}
            contribution={focusHabit.goalTitle ? `→ ${focusHabit.goalTitle}` : null}
            onContributionPress={
              focusHabit.goalId ? () => router.push(`/goals?goalId=${focusHabit.goalId}` as Href) : undefined
            }
            meta={
              recoveryStep
                ? `${recoveryStep.minutes}${t("m minimum")} · ${t("Your history stays intact.")}`
                : progressLine(focusHabit)
            }
            progress={
              focusHabit.measurementType === 'TIME' || focusHabit.measurementType === 'COUNT' ? (
                <ProgressRail
                  ratio={habitRatio(focusHabit)}
                  height={10}
                  testID="current-action-rail"
                />
              ) : null
            }
            action={
              habitCanDone(focusHabit) ? (
                <Button
                  title={t("Mark done")}
                  onPress={() => onMarkDone(focusHabit)}
                  loading={logEntry.isPending}
                  testID={`habit-done-${focusHabit.id}`}
                  fullWidth
                />
              ) : (
                <Button
                  title={t("Start focus")}
                  onPress={() => onStart({ habitId: focusHabit.id, plannedMinutes: recoveryStep?.minutes })}
                  loading={startSession.isPending}
                  testID="current-action"
                  fullWidth
                />
              )
            }
            secondaryAction={
              <Button
                title={habitCanMinimum(focusHabit) ? t("Mark minimum") : t("Skip for today")}
                variant={habitCanMinimum(focusHabit) ? "quiet" : "ghost"}
                size="sm"
                onPress={() =>
                  habitCanMinimum(focusHabit)
                    ? onMarkMinimum(focusHabit)
                    : router.push(`/habits/${focusHabit.id}/skip`)
                }
                testID="current-action-secondary"
              />
            }
          />
        ) : null}

        <MissedActionsSection
          items={missedTasks}
          today={data.date}
          onStart={onStart}
          starting={startSession.isPending}
        />

        {nextTasks.length > 0 ? (
          <View style={styles.group} testID="today-next">
            <SectionHeader title={t("Next")} />
            {nextTasks.map((task) => (
              <TaskRow key={task.id} task={task} track={trackOf(task)} onStart={onStart} starting={startSession.isPending} />
            ))}
          </View>
        ) : null}

        {listedOpenHabits.length > 0 || settledHabits.length > 0 ? (
          <View style={styles.group}>
            <SectionHeader title={t("Habits & small actions")} />
            {[...listedOpenHabits, ...settledHabits].map((habit) => (
              <TodayHabitItem
                key={habit.id}
                habit={habit}
                onStart={onStartHabit}
                onMarkDone={onMarkDone}
                onMarkMinimum={onMarkMinimum}
                onSkip={onSkipHabit}
                onUndoSkip={onUndoSkip}
                undoing={undoEntry.isPending}
                starting={startSession.isPending}
                marking={logEntry.isPending}
              />
            ))}
          </View>
        ) : null}

        {needsTimeTasks.length > 0 ? (
          <View style={styles.group} testID="needs-time">
            <SectionHeader title={t("Needs a time")} />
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

        <View style={styles.group} testID="today-secondary-actions">
          <SectionHeader title={t("Plan and log")} />
          <TodayPlanningActions />
          <SecondaryActionRow
            title={t("Log work")}
            description={t("Add work you did without the timer")}
            icon="create-outline"
            onPress={() => router.push('/log')}
            testID="log-work"
          />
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
