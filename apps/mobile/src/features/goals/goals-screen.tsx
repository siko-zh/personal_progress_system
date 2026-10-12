import { t, useTranslation, errorMessage, currentLocaleTag } from '@/lib/i18n';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/design';
import { EmptyView, ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAreas, useAreaTasks, useGoals, useToggleTask } from './use-goals';
import { useAreaHabits, useGoalHabits } from '@/features/habits/use-habits';
import type { AreaHistoryDto } from '@/features/progress/use-history';
import { useHistory } from '@/features/progress/use-history';
import type { HabitDto } from '@/features/habits/types';
import type { AreaDto, GoalDto, GoalTaskDto } from './types';
import { useSessions } from '@/features/history/use-history';
import type { WorkSessionListItemDto } from '@/features/history/types';
import { GoalEditFields } from './goal-edit-fields';

function formatMinutes(minutes: number): string {
  if (minutes < 60) return t("{{0}}m", Math.round(minutes));
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest === 0 ? t("{{0}}h", hours) : t("{{0}}h {{1}}m", hours, rest);
}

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

  return (
    <Pressable
      testID={`habit-${habit.id}`}
      accessibilityRole="button"
      onPress={() => router.push(`/habits/${habit.id}`)}
      style={styles.taskRow}>
      <Ionicons name="repeat-outline" size={22} color={theme.colors.textSecondary} />
      <View style={styles.taskInfo}>
        <ThemedText variant="body">{habit.title}</ThemedText>
        {habit.normalTarget ? (
          <ThemedText variant="small" color="textSecondary">
            {habit.normalTarget}{t("m")}{" "}{habit.minimumTarget ? t(" · min {{0}}m", habit.minimumTarget) : ''}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

function AreaBlock({ area, evidence }: { area: AreaDto; evidence?: AreaHistoryDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const [renderedAt] = useState(() => Date.now());
  const tasks = useAreaTasks(area.id);
  const habits = useAreaHabits(area.id);

  const evidenceLine = evidence
    ? t("{{0}} · {{1}} sessions · {{2}} tasks", formatMinutes(evidence.workMinutes), evidence.sessions, evidence.tasksCompleted)
    : null;
  const countsLine =
    !evidence && tasks.data && habits.data
      ? t("{{0}} {{1}} · {{2}} {{3}}", tasks.data.length, tasks.data.length === 1 ? 'task' : 'tasks', habits.data.length, habits.data.length === 1 ? 'habit' : 'habits')
      : null;
  const taskList = tasks.data ?? [];
  const upcomingTasks = taskList
    .filter((task) => task.scheduledStart && ['TODO', 'IN_PROGRESS'].includes(task.status)
      && new Date(task.scheduledStart).getTime() >= renderedAt)
    .sort((first, second) => new Date(first.scheduledStart!).getTime() - new Date(second.scheduledStart!).getTime());
  const otherTasks = taskList.filter((task) => !upcomingTasks.some((upcoming) => upcoming.id === task.id));

  return (
    <View style={styles.area}>
      <ThemedText variant="subtitle">{area.title}</ThemedText>
      {evidenceLine ? (
        <ThemedText variant="small" color="textSecondary" testID={`area-evidence-${area.id}`}>
          {evidenceLine}
        </ThemedText>
      ) : countsLine ? (
        <ThemedText variant="small" color="textTertiary">
          {countsLine}
        </ThemedText>
      ) : null}
      {habits.data && habits.data.length > 0
        ? habits.data.map((habit) => <HabitRow key={habit.id} habit={habit} />)
        : null}
      <Button
        title={t("+ Add habit")}
        variant="ghost"
        size="sm"
        onPress={() =>
          router.push(`/habits/new?${new URLSearchParams({ areaId: area.id }).toString()}`)
        }
        testID={`add-habit-${area.id}`}
      />
      {tasks.isPending ? (
        <ThemedText variant="small" color="textTertiary">{t("Loading tasks…")}</ThemedText>
      ) : (
        <>
          {upcomingTasks.length > 0 ? <SectionLabel>{t("Upcoming planned work")}</SectionLabel> : null}
          {upcomingTasks.map((task) => <TaskRow key={task.id} task={task} />)}
          {otherTasks.length > 0 ? <SectionLabel>{t("Other tasks")}</SectionLabel> : null}
          {otherTasks.map((task) => <TaskRow key={task.id} task={task} />)}
        </>
      )}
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
  evidenceByArea,
  historyReady,
  evidence,
  recentSessions,
  sessionsPending,
  sessionsError,
}: {
  goal: GoalDto;
  expanded: boolean;
  onToggle: () => void;
  evidenceByArea: Map<string | null, AreaHistoryDto>;
  historyReady: boolean;
  evidence: AreaHistoryDto[];
  recentSessions: WorkSessionListItemDto[];
  sessionsPending: boolean;
  sessionsError: boolean;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const areas = useAreas(expanded ? goal.id : null);
  const [editing, setEditing] = useState(false);
  const goalHabits = useGoalHabits(expanded ? goal.id : null);
  const workMinutes = evidence.reduce((total, item) => total + item.workMinutes, 0);
  const sessions = evidence.reduce((total, item) => total + item.sessions, 0);
  const completedTasks = evidence.reduce((total, item) => total + item.tasksCompleted, 0);

  return (
    <View
      style={[
        styles.destinationCard,
        {
          backgroundColor: theme.colors.backgroundElevated,
          borderColor: expanded ? theme.colors.accentBorder : theme.colors.separator,
          borderRadius: theme.radius.xl,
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
                backgroundColor: theme.colors.accentFaint,
                borderColor: theme.colors.accentBorder,
              },
            ]}>
            <Ionicons name="flag-outline" size={22} color={theme.colors.accentPrimary} />
          </View>
          <View style={styles.taskInfo}>
            <ThemedText variant="title" numberOfLines={2}>{goal.title}</ThemedText>
            <ThemedText variant="small" color="textTertiary" numberOfLines={2}>
              {goal.description ?? t("A direction built through repeated effort")}
            </ThemedText>
          </View>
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
            <ThemedText variant="metric" color="accentPrimary">
              {formatMinutes(workMinutes)}
            </ThemedText>
            <ThemedText variant="caption" color="textTertiary">{t("accumulated · 3 months")}</ThemedText>
          </View>
          <View style={styles.evidenceStat}>
            <ThemedText variant="subtitle">{sessions}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">{t("sessions")}</ThemedText>
          </View>
          <View style={styles.evidenceStat}>
            <ThemedText variant="subtitle">{completedTasks}</ThemedText>
            <ThemedText variant="caption" color="textTertiary">{t("tasks")}</ThemedText>
          </View>
        </View>
      ) : (
        <ThemedText variant="caption" color="textTertiary">{t("Your first linked action will begin this trajectory.")}</ThemedText>
      )}
      {expanded ? (
        <View style={styles.areas}>
          {editing ? <GoalEditFields goal={goal} onClose={() => setEditing(false)} /> : <Button title={t('Edit goal')} variant="ghost" onPress={() => setEditing(true)} testID={`edit-goal-${goal.id}`} />}
          <View style={styles.area}>
            <SectionLabel>{t("Why this matters")}</SectionLabel>
            <ThemedText variant="body" color="textSecondary">
              {goal.description ?? t("A direction built through repeated effort")}
            </ThemedText>
          </View>
          <View style={styles.area}>
            <SectionLabel>{t("Habits")}</SectionLabel>
            {(goalHabits.data ?? []).map((habit) => (
              <HabitRow key={habit.id} habit={habit} />
            ))}
            <Button
              title={t("+ Add habit")}
              variant="ghost"
              onPress={() =>
                router.push(`/habits/new?${new URLSearchParams({ goalId: goal.id }).toString()}`)
              }
              testID={`add-goal-habit-${goal.id}`}
            />
            <Button
              title={t("Describe in words")}
              variant="ghost"
              onPress={() =>
                router.push(`/ai-habit?${new URLSearchParams({ goalId: goal.id }).toString()}`)
              }
              testID={`ai-goal-habit-${goal.id}`}
            />
          </View>

          {historyReady ? <SectionLabel>{t("Last 3 months")}</SectionLabel> : null}
          {areas.isPending ? (
            <ThemedText variant="small" color="textSecondary">{t("Loading areas…")}</ThemedText>
          ) : areas.data?.length ? (
            <View style={styles.areas}>
              {areas.data.map((area) => (
                <AreaBlock key={area.id} area={area} evidence={evidenceByArea.get(area.id)} />
              ))}
            </View>
          ) : (
            <EmptyView
              inline
              title={t("No areas yet")}
              hint={t("Areas are optional — habits can attach directly to this goal")}
            />
          )}

          <View style={styles.area}>
            <SectionLabel>{t("Recent activity")}</SectionLabel>
            {sessionsPending ? (
              <ThemedText variant="small" color="textTertiary">{t("Loading history…")}</ThemedText>
            ) : sessionsError ? (
              <ThemedText variant="small" color="textTertiary">{t("Recent results are unavailable.")}</ThemedText>
            ) : recentSessions.length > 0 ? (
              recentSessions.map((session) => <GoalSessionRow key={session.id} session={session} />)
            ) : (
              <ThemedText variant="small" color="textTertiary">{t("No goal-linked sessions yet.")}</ThemedText>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function GoalsScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const params = useLocalSearchParams<{ goalId?: string | string[] }>();
  const requestedGoalId = Array.isArray(params.goalId) ? params.goalId[0] : params.goalId;
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(requestedGoalId ?? null);
  const router = useRouter();
  const goals = useGoals();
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

  const evidenceByArea = new Map(
    (history.data?.byArea ?? []).map((area) => [area.areaId, area]),
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <ThemedText variant="section" color="accentPrimary">{t("Goals")}</ThemedText>
            <ThemedText variant="feature">{t("Where you are going")}</ThemedText>
            <ThemedText variant="small" color="textTertiary">{t("Destinations made real by habits, tasks and focused work.")}</ThemedText>
          </View>
          <Button
            title={t("Create")}
            variant="ghost"
            onPress={() => router.push('/goals/new')}
            testID="create-goal"
          />
        </View>
        {goals.data.length === 0 ? (
          <EmptyState
              headline={t('Name the direction you want to build.')}
              body={t('Habits, tasks and every focused session will gather beneath it.')}
            actions={
              <Button
                title={t("Create your first goal")}
                onPress={() => router.push('/goals/new')}
                testID="create-first-goal"
                fullWidth
              />
            }
          />
        ) : (
          goals.data.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              expanded={expandedGoalId === goal.id}
              onToggle={() => setExpandedGoalId(expandedGoalId === goal.id ? null : goal.id)}
              evidenceByArea={evidenceByArea}
              historyReady={!history.isPending && !history.isError}
              evidence={(history.data?.byArea ?? []).filter((area) => area.goalId === goal.id)}
              recentSessions={(sessions.data ?? [])
                .filter((session) => session.goalId === goal.id && session.status === 'COMPLETED')
                .slice(0, 5)}
              sessionsPending={sessions.isPending}
              sessionsError={sessions.isError}
            />
          ))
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerCopy: { flex: 1, gap: 3 },
  destinationCard: {
    gap: 16,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  destinationMark: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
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
});
