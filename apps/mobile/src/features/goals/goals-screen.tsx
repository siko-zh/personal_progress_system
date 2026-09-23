import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/states';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAreas, useAreaTasks, useGoals, useToggleTask } from './use-goals';
import { useAreaHabits } from '@/features/habits/use-habits';
import type { HabitDto } from '@/features/habits/types';
import type { AreaDto, GoalDto, GoalTaskDto } from './types';

function TaskRow({ task }: { task: GoalTaskDto }) {
  const theme = useTheme();
  const router = useRouter();
  const toggle = useToggleTask();
  const completed = task.status === 'COMPLETED';
  const skipped = task.status === 'SKIPPED';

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
              {task.estimatedMinutes}m
            </ThemedText>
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
            {skipped ? 'Skipped · change' : 'Skip'}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

function HabitRow({ habit }: { habit: HabitDto }) {
  const router = useRouter();
  const theme = useTheme();

  return (
    <Pressable
      testID={`habit-${habit.id}`}
      accessibilityRole="button"
      onPress={() => router.push(`/goals/habits/${habit.id}`)}
      style={styles.taskRow}>
      <Ionicons name="repeat-outline" size={22} color={theme.colors.textSecondary} />
      <View style={styles.taskInfo}>
        <ThemedText variant="body">{habit.title}</ThemedText>
        {habit.normalTarget ? (
          <ThemedText variant="small" color="textSecondary">
            {habit.normalTarget}m{habit.minimumTarget ? ` · min ${habit.minimumTarget}m` : ''}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

function AreaBlock({ area }: { area: AreaDto }) {
  const router = useRouter();
  const tasks = useAreaTasks(area.id);
  const habits = useAreaHabits(area.id);

  return (
    <View style={styles.area}>
      <ThemedText variant="subtitle">{area.title}</ThemedText>
      {habits.data && habits.data.length > 0
        ? habits.data.map((habit) => <HabitRow key={habit.id} habit={habit} />)
        : null}
      <Button
        title="+ Add habit"
        variant="ghost"
        onPress={() => router.push(`/goals/habits/new?areaId=${area.id}`)}
        testID={`add-habit-${area.id}`}
      />
      {tasks.isPending ? (
        <ThemedText variant="small" color="textSecondary">
          Loading tasks…
        </ThemedText>
      ) : (
        tasks.data?.map((task) => <TaskRow key={task.id} task={task} />)
      )}
    </View>
  );
}

function GoalCard({ goal, expanded, onToggle }: { goal: GoalDto; expanded: boolean; onToggle: () => void }) {
  const theme = useTheme();
  const areas = useAreas(expanded ? goal.id : null);

  return (
    <Card>
      <Pressable onPress={onToggle} testID={`goal-${goal.id}`}>
        <View style={styles.goalHeader}>
          <View style={styles.taskInfo}>
            <ThemedText variant="subtitle">{goal.title}</ThemedText>
            <ThemedText variant="small" color="textSecondary">
              {goal.status} · {goal.priority}
            </ThemedText>
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={theme.colors.textSecondary}
          />
        </View>
      </Pressable>
      {expanded ? (
        <View style={styles.areas}>
          {areas.isPending ? (
            <ThemedText variant="small" color="textSecondary">
              Loading areas…
            </ThemedText>
          ) : areas.data?.length ? (
            areas.data.map((area) => <AreaBlock key={area.id} area={area} />)
          ) : (
            <EmptyView title="No areas yet" hint="Break this goal into areas" />
          )}
        </View>
      ) : null}
    </Card>
  );
}

export function GoalsScreen() {
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const router = useRouter();
  const goals = useGoals();

  if (goals.isPending) {
    return (
      <Screen>
        <LoadingView text="Loading goals…" />
      </Screen>
    );
  }

  if (goals.isError) {
    return (
      <Screen>
        <ErrorView
          message={goals.error instanceof Error ? goals.error.message : 'Request failed'}
          onRetry={() => void goals.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.header}>
          <ThemedText variant="title">Goals</ThemedText>
          <Button
            title="+ Create"
            variant="ghost"
            onPress={() => router.push('/goals/new')}
            testID="create-goal"
          />
        </View>
        {goals.data.length === 0 ? (
          <View>
            <EmptyView title="No goals yet" hint="Create your first goal to start tracking" />
            <Button
              title="Create goal"
              variant="secondary"
              onPress={() => router.push('/goals/new')}
              testID="create-first-goal"
            />
          </View>
        ) : (
          goals.data.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              expanded={expandedGoalId === goal.id}
              onToggle={() => setExpandedGoalId(expandedGoalId === goal.id ? null : goal.id)}
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  areas: {
    marginTop: 12,
    gap: 12,
  },
  area: {
    gap: 6,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  taskInfo: {
    flex: 1,
    gap: 2,
  },
  skipLink: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
  },
});
