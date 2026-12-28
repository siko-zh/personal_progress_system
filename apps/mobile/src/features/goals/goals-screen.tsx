import { t, useTranslation, errorMessage, currentLocaleTag, plural, formatMinutes } from '@/lib/i18n';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { EmptyState, StreakBadge, StreakPanel } from '@/components/design';
import { CountUp } from '@/components/design/count-up';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { cardSurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { edgeShadow } from '@/theme/spacing';
import { trackColors } from '@/theme/track-color';
import type { TrackStreak } from '@/local-data/progress/track-streak';
import {
  useArchiveGoal,
  useGoals,
  useGoalTasks,
  useRestoreGoal,
  useToggleTask,
  useTrackStreaks,
} from './use-goals';
import { useGoalHabits } from '@/features/habits/use-habits';
import { habitTargetMeta } from '@/features/habits/target-label';
import type { AreaHistoryDto } from '@/features/progress/use-history';
import { useHistory } from '@/features/progress/use-history';
import type { HabitDto } from '@/features/habits/types';
import type { GoalDto, GoalTaskDto } from './types';
import { useSessions } from '@/features/history/use-history';
import type { WorkSessionListItemDto } from '@/features/history/types';
import { GoalEditFields } from './goal-edit-fields';

function TaskRow({ task }: { task: GoalTaskDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const toggle = useToggleTask();
  const completed = task.status === 'COMPLETED';
  const skipped = task.status === 'SKIPPED';
  const scheduled = task.scheduledStart
    ? new Date(task.scheduledStart).toLocaleString(currentLocaleTag(), {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <View>
      <Pressable
        testID={`task-${task.id}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed }}
        onPress={() => toggle.mutate({ taskId: task.id, completed: !completed })}
        style={styles.taskRow}>
        <Ionicons
          name={completed ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={completed ? theme.colors.statusSuccess : theme.colors.textSecondary}
        />
        <View style={styles.taskInfo}>
          <ThemedText
            variant="body"
            color={completed ? 'textSecondary' : 'textPrimary'}
            style={completed ? styles.completedTitle : undefined}>
            {task.title}
          </ThemedText>
          {task.estimatedMinutes ? (
            <ThemedText variant="small" color="textSecondary">
              {task.estimatedMinutes}{t("m")}</ThemedText>
          ) : null}
          {scheduled ? (
            <ThemedText variant="caption" color="textTertiary">{t("Scheduled {{0}}", scheduled)}</ThemedText>
          ) : null}
        </View>
      </Pressable>
      {completed ? null : (
        <Pressable
          testID={`skip-task-${task.id}`}
          accessibilityRole="button"
          onPress={() => router.push(`/goals/tasks/${task.id}/skip`)}
          style={styles.skipLink}>
          <ThemedText variant="small" color="textSecondary">
            {skipped ? t("Skipped · change") : t("Skip")}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

function HabitRow({ habit }: { habit: HabitDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();

  const targetMeta = habitTargetMeta(habit);

  return (
    <Pressable
      testID={`habit-${habit.id}`}
      accessibilityRole="button"
      onPress={() => router.push(`/habits/${habit.id}`)}
      style={styles.taskRow}>
      <Ionicons name="repeat-outline" size={22} color={theme.colors.textSecondary} />
      <View style={styles.taskInfo}>
        <ThemedText variant="body">{habit.title}</ThemedText>
        {targetMeta ? (
          <ThemedText variant="small" color="textSecondary">
            {targetMeta}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

/** One level under the track (spec §0.6): its tasks, upcoming planned work first. */
function TrackTasks({ goalId }: { goalId: string }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const [renderedAt] = useState(() => Date.now());
  const tasks = useGoalTasks(goalId);
  const taskList = tasks.data ?? [];
  const upcomingTasks = taskList
    .filter((task) => task.scheduledStart && ['TODO', 'IN_PROGRESS'].includes(task.status)
      && new Date(task.scheduledStart).getTime() >= renderedAt)
    .sort((first, second) => new Date(first.scheduledStart!).getTime() - new Date(second.scheduledStart!).getTime());
  const otherTasks = taskList.filter((task) => !upcomingTasks.some((upcoming) => upcoming.id === task.id));

  return (
    <View style={styles.area} testID={`track-tasks-${goalId}`}>
      <SectionLabel>{t("Tasks")}</SectionLabel>
      {tasks.isPending ? (
        <ThemedText variant="small" color="textTertiary">{t("Loading tasks…")}</ThemedText>
      ) : (
        <>
          {upcomingTasks.length > 0 ? (
            <ThemedText variant="small" color="textTertiary">{t("Upcoming planned work")}</ThemedText>
          ) : null}
          {upcomingTasks.map((task) => <TaskRow key={task.id} task={task} />)}
          {upcomingTasks.length > 0 && otherTasks.length > 0 ? (
            <ThemedText variant="small" color="textTertiary">{t("Other tasks")}</ThemedText>
          ) : null}
          {otherTasks.map((task) => <TaskRow key={task.id} task={task} />)}
        </>
      )}
      <Button
        title={t("+ Add task")}
        variant="quiet"
        onPress={() => router.push(`/tasks/new?${new URLSearchParams({ goalId }).toString()}`)}
        testID={`add-goal-task-${goalId}`}
      />
    </View>
  );
}

function GoalSessionRow({ session }: { session: WorkSessionListItemDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const target = session.title ?? session.taskTitle ?? session.habitTitle ?? t("Focused work");
  const date = new Date(session.startedAt).toLocaleDateString(currentLocaleTag(), {
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={[styles.sessionRow, { borderBottomColor: theme.colors.separator }]}>
      <View style={styles.taskInfo}>
        <ThemedText variant="body">{target}</ThemedText>
        <ThemedText variant="caption" color="textTertiary">
          {date} · {formatMinutes(session.durationMinutes ?? 0)}
        </ThemedText>
        {session.resultNote ? <ThemedText variant="small" color="textSecondary">→ {session.resultNote}</ThemedText> : null}
      </View>
    </View>
  );
}

function GoalCard({
  goal,
  expanded,
  onToggle,
  evidence,
  streak,
  recentSessions,
  sessionsPending,
  sessionsError,
}: {
  goal: GoalDto;
  expanded: boolean;
  onToggle: () => void;
  evidence: AreaHistoryDto[];
  streak?: TrackStreak;
  recentSessions: WorkSessionListItemDto[];
  sessionsPending: boolean;
  sessionsError: boolean;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const narrow = useWindowDimensions().width < 360;
  const track = trackColors(theme.colors, goal.color);
  const [editing, setEditing] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const archiveGoal = useArchiveGoal();
  const goalHabits = useGoalHabits(expanded ? goal.id : null);
  const workMinutes = evidence.reduce((total, item) => total + item.workMinutes, 0);
  const sessions = evidence.reduce((total, item) => total + item.sessions, 0);
  const completedTasks = evidence.reduce((total, item) => total + item.tasksCompleted, 0);

  return (
    <View
      style={[
        styles.destinationCard,
        cardSurface(theme),
        expanded && {
          borderColor: theme.colors.accentBorder,
          boxShadow: edgeShadow(theme.colors.accentBorder, theme.edge.card),
        },
      ]}>
      <Pressable
        onPress={onToggle}
        testID={`goal-${goal.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${goal.title}. ${expanded ? t("Collapse details") : t("Expand details")}`}
        accessibilityState={{ expanded }}>
        <View style={styles.goalHeader}>
          <View
            style={[
              styles.destinationMark,
              {
                backgroundColor: track.fill,
                boxShadow: edgeShadow(track.edge, theme.edge.card),
                borderRadius: theme.radius.md,
              },
            ]}
            testID={`goal-mark-${goal.id}`}>
            <Ionicons name="flag" size={22} color={track.on} />
          </View>
          <View style={styles.taskInfo}>
            <ThemedText variant="title" numberOfLines={2}>{goal.title}</ThemedText>
            {goal.description ? (
              <ThemedText variant="small" color="textTertiary" numberOfLines={2}>
                {goal.description}
              </ThemedText>
            ) : null}
          </View>
          {!expanded ? <StreakBadge streak={streak} testID={`goal-streak-badge-${goal.id}`} /> : null}
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={theme.colors.textSecondary}
          />
        </View>
      </Pressable>

      {workMinutes > 0 || sessions > 0 || completedTasks > 0 ? (
        <View style={[styles.evidence, { borderTopColor: theme.colors.separator }]}>
          <View style={styles.evidencePrimary}>
            <CountUp
              value={workMinutes}
              format={formatMinutes}
              variant={narrow ? 'headline' : 'metric'}
              numberOfLines={1}
              style={{ color: track.base }}
            />
            <ThemedText variant="caption" color="textTertiary">{t("accumulated · 3 months")}</ThemedText>
          </View>
          <View style={styles.evidenceStat}>
            <ThemedText variant="headline">{sessions}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">{plural(sessions, 'session')}</ThemedText>
          </View>
          <View style={styles.evidenceStat}>
            <ThemedText variant="headline">{completedTasks}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">{plural(completedTasks, 'task')}</ThemedText>
          </View>
        </View>
      ) : (
        <ThemedText variant="caption" color="textTertiary">{t("Your first linked action will begin this trajectory.")}</ThemedText>
      )}
      {expanded ? (
        <View style={styles.areas}>
          {streak ? (
            <StreakPanel
              streak={streak}
              color={goal.color}
              onEnable={() => setEditing(true)}
              testID={`goal-streak-${goal.id}`}
            />
          ) : null}
          {editing ? (
            <GoalEditFields
              goal={goal}
              initialWeeklyNorm={streak?.configuredNorm ?? null}
              onClose={() => setEditing(false)}
            />
          ) : (
            <Button title={t('Edit track')} variant="quiet" onPress={() => setEditing(true)} testID={`edit-goal-${goal.id}`} />
          )}
          <View style={styles.area}>
            <SectionLabel>{t("Habits")}</SectionLabel>
            {(goalHabits.data ?? []).map((habit) => (
              <HabitRow key={habit.id} habit={habit} />
            ))}
            <Button
              title={t("+ Add habit")}
              variant="quiet"
              onPress={() =>
                router.push(`/habits/new?${new URLSearchParams({ goalId: goal.id }).toString()}`)
              }
              testID={`add-goal-habit-${goal.id}`}
            />
          </View>

          <TrackTasks goalId={goal.id} />

          <View style={styles.area}>
            <SectionLabel>{t("Recent activity")}</SectionLabel>
            {sessionsPending ? (
              <ThemedText variant="small" color="textTertiary">{t("Loading history…")}</ThemedText>
            ) : sessionsError ? (
              <ThemedText variant="small" color="textTertiary">{t("Recent results are unavailable.")}</ThemedText>
            ) : recentSessions.length > 0 ? (
              recentSessions.map((session) => <GoalSessionRow key={session.id} session={session} />)
            ) : (
              <ThemedText variant="small" color="textTertiary">{t("No sessions in this track yet.")}</ThemedText>
            )}
          </View>

          {confirmingArchive ? (
            <View
              style={[
                styles.confirm,
                { borderColor: theme.colors.statusError, borderRadius: theme.radius.md },
              ]}
              testID={`archive-goal-confirm-${goal.id}`}>
              <ThemedText variant="headline">{t("Archive “{{0}}”?", goal.title)}</ThemedText>
              <ThemedText variant="small" color="textSecondary">
                {goalHabits.data?.length
                  ? `${t("Its active habits ({{0}}) leave Today with it.", goalHabits.data.length)} `
                  : ''}
                {t("Sessions and results stay in your history, and you can restore the track from the archive.")}
              </ThemedText>
              {archiveGoal.error ? (
                <ThemedText variant="small" color="statusError" accessibilityRole="alert">
                  {errorMessage(archiveGoal.error)}
                </ThemedText>
              ) : null}
              <Button
                title={t("Archive track")}
                variant="danger"
                fullWidth
                loading={archiveGoal.isPending}
                onPress={() => archiveGoal.mutate(goal.id)}
                testID={`archive-goal-confirm-button-${goal.id}`}
              />
              <Button
                title={t("Cancel")}
                variant="ghost"
                fullWidth
                disabled={archiveGoal.isPending}
                onPress={() => setConfirmingArchive(false)}
              />
            </View>
          ) : (
            <Button
              title={t("Archive track")}
              variant="dangerGhost"
              onPress={() => setConfirmingArchive(true)}
              testID={`archive-goal-${goal.id}`}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

function ArchivedGoalRow({ goal }: { goal: GoalDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const restoreGoal = useRestoreGoal();

  return (
    <View style={styles.taskRow} testID={`archived-goal-${goal.id}`}>
      <View style={styles.taskInfo}>
        <ThemedText variant="body" color="textSecondary">{goal.title}</ThemedText>
        {restoreGoal.error ? (
          <ThemedText variant="small" color="statusError" accessibilityRole="alert">
            {errorMessage(restoreGoal.error)}
          </ThemedText>
        ) : null}
      </View>
      <Button
        title={t("Restore")}
        variant="quiet"
        size="sm"
        loading={restoreGoal.isPending}
        onPress={() => restoreGoal.mutate(goal.id)}
        testID={`restore-goal-${goal.id}`}
      />
    </View>
  );
}

export function GoalsScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const params = useLocalSearchParams<{ goalId?: string | string[] }>();
  const requestedGoalId = Array.isArray(params.goalId) ? params.goalId[0] : params.goalId;
  const [lastRequestedGoalId, setLastRequestedGoalId] = useState<string | undefined>(requestedGoalId);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(requestedGoalId ?? null);
  if (requestedGoalId !== lastRequestedGoalId) {
    setLastRequestedGoalId(requestedGoalId);
    if (requestedGoalId) setExpandedGoalId(requestedGoalId);
  }
  const router = useRouter();
  const goals = useGoals();
  const streaks = useTrackStreaks();
  const history = useHistory('THREE_MONTHS');
  const sessions = useSessions(100);

  if (goals.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  if (goals.isError) {
    return (
      <Screen>
        <ErrorView
          message={goals.error instanceof Error ? errorMessage(goals.error) : t("Request failed")}
          onRetry={() => void goals.refetch()}
        />
      </Screen>
    );
  }

  const activeGoals = goals.data.filter((goal) => goal.status !== 'ARCHIVED');
  const archivedGoals = goals.data.filter((goal) => goal.status === 'ARCHIVED');

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        <BackButton />
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <ThemedText variant="micro" color="accentPrimary">{t("Tracks")}</ThemedText>
            <ThemedText variant="title">{t("Where you are going")}</ThemedText>
            <ThemedText variant="small" color="textTertiary">{t("Long-term directions built by habits, tasks and focused work.")}</ThemedText>
          </View>
          <Button
            title={t("Create")}
            variant="quiet"
            onPress={() => router.push('/goals/new')}
            testID="create-goal"
          />
        </View>
        {activeGoals.length === 0 ? (
          <EmptyState
              headline={t('Name the direction you want to build.')}
              body={t('Habits, tasks and every focused session will gather beneath it.')}
            actions={
              <Button
                title={t("Create your first track")}
                onPress={() => router.push('/goals/new')}
                testID="create-first-goal"
                fullWidth
              />
            }
          />
        ) : (
          activeGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              expanded={expandedGoalId === goal.id}
              onToggle={() => setExpandedGoalId(expandedGoalId === goal.id ? null : goal.id)}
              evidence={(history.data?.byArea ?? []).filter((area) => area.goalId === goal.id)}
              streak={streaks.data?.[goal.id]}
              recentSessions={(sessions.data ?? [])
                .filter((session) => session.goalId === goal.id && session.status === 'COMPLETED')
                .slice(0, 5)}
              sessionsPending={sessions.isPending}
              sessionsError={sessions.isError}
            />
          ))
        )}
        {archivedGoals.length > 0 ? (
          <View style={styles.area} testID="archived-goals">
            <SectionLabel>{t("Archive")}</SectionLabel>
            {archivedGoals.map((goal) => (
              <ArchivedGoalRow key={goal.id} goal={goal} />
            ))}
          </View>
        ) : null}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerCopy: { flex: 1, gap: 3 },
  destinationCard: {
    gap: 16,
    padding: 20,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  destinationMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evidence: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  evidencePrimary: { flex: 1, gap: 1 },
  evidenceStat: { alignItems: 'flex-end', gap: 1 },
  areas: {
    marginTop: 8,
    gap: 14,
  },
  area: {
    gap: 8,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingVertical: 6,
  },
  taskInfo: {
    flex: 1,
    gap: 2,
  },
  skipLink: {
    alignSelf: 'flex-end',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
  },
  sessionRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  confirm: { gap: 10, padding: 16, borderWidth: 2 },
});
