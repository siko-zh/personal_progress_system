import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/states';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useCompleteSession, useStartSession, useTodayDashboard } from './use-today';
import type { TaskDto } from './types';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

function formatMinutes(minutes: number | null): string | null {
  if (minutes === null || minutes === undefined) return null;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function weekChangeText(change: number): string {
  if (change > 0) return `↑ +${change} this week`;
  if (change < 0) return `↓ ${change} this week`;
  return '→ same as last week';
}

function TaskRow({ task }: { task: TaskDto }) {
  const startSession = useStartSession();
  const start = formatTime(task.scheduledStart);
  const end = formatTime(task.scheduledEnd);
  const estimate = formatMinutes(task.estimatedMinutes);
  const meta = [start && end ? `${start}–${end}` : start, estimate].filter(Boolean).join(' · ');

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.taskInfo}>
          <ThemedText variant="subtitle">{task.title}</ThemedText>
          {meta ? (
            <ThemedText variant="small" color="textSecondary">
              {meta}
            </ThemedText>
          ) : null}
        </View>
        <Button
          title="Start"
          variant="secondary"
          onPress={() => startSession.mutate(task.id)}
          loading={startSession.isPending}
          testID={`start-task-${task.id}`}
        />
      </View>
    </Card>
  );
}

export function TodayScreen() {
  const dashboard = useTodayDashboard();
  const completeSession = useCompleteSession();

  if (dashboard.isPending) {
    return (
      <Screen>
        <LoadingView text="Loading today…" />
      </Screen>
    );
  }

  if (dashboard.isError) {
    return (
      <Screen>
        <ErrorView
          message={dashboard.error instanceof Error ? dashboard.error.message : 'Request failed'}
          onRetry={() => void dashboard.refetch()}
        />
      </Screen>
    );
  }

  const data = dashboard.data;
  const session = data.activeSession;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <ThemedText variant="title">{greeting()}</ThemedText>

        <Card>
          <ThemedText variant="small" color="textSecondary">
            MOMENTUM
          </ThemedText>
          <ThemedText variant="display">{data.momentum.score}</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {weekChangeText(data.momentum.weekChange)}
          </ThemedText>
          <ThemedText variant="small" color="textSecondary">
            Streak: {data.momentum.streak} {data.momentum.streak === 1 ? 'day' : 'days'}
          </ThemedText>
        </Card>

        {session ? (
          <Card>
            <View style={styles.row}>
              <View style={styles.taskInfo}>
                <ThemedText variant="subtitle">Session running</ThemedText>
                <ThemedText variant="small" color="textSecondary">
                  Started at {formatTime(session.startedAt) ?? '—'}
                </ThemedText>
              </View>
              <Button
                title="Stop"
                onPress={() => completeSession.mutate(session.id)}
                loading={completeSession.isPending}
                testID="stop-session"
              />
            </View>
          </Card>
        ) : null}

        <ThemedText variant="title">Today</ThemedText>
        {data.todayTasks.length === 0 ? (
          <EmptyView title="Nothing scheduled" hint="Add tasks to plan your day" />
        ) : (
          data.todayTasks.map((task) => <TaskRow key={task.id} task={task} />)
        )}

        <Card>
          <ThemedText variant="small" color="textSecondary">
            CAPACITY
          </ThemedText>
          <ThemedText variant="body">Not enough data yet</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {data.capacity.note}
          </ThemedText>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
    paddingBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  taskInfo: {
    flex: 1,
    gap: 2,
  },
});
