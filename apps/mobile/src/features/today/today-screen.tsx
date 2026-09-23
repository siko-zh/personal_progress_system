import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Divider } from '@/components/divider';
import { EmptyView, ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { MomentumView } from '@/components/momentum-view';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { RecoveryCard } from '@/features/recovery/recovery-card';
import { useTheme } from '@/hooks/use-theme';
import { hapticCommit } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useStartSession, useTodayDashboard, type StartSessionTarget } from './use-today';
import type { ActiveSessionDto, TaskDto } from './types';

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

function taskMeta(task: TaskDto): string | null {
  const start = formatTime(task.scheduledStart);
  const end = formatTime(task.scheduledEnd);
  const estimate = formatMinutes(task.estimatedMinutes);
  const when = start && end ? `${start}–${end}` : start;
  const parts = [when, estimate].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function NowTaskBlock({
  task,
  onStart,
  starting,
}: {
  task: TaskDto;
  onStart: (target?: StartSessionTarget) => void;
  starting: boolean;
}) {
  const theme = useTheme();
  const meta = taskMeta(task);

  return (
    <View
      style={[
        styles.nowBlock,
        {
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.md,
        },
      ]}>
      <ThemedText variant="subtitle">{task.title}</ThemedText>
      {meta ? (
        <ThemedText variant="small" color="textSecondary">
          {meta}
        </ThemedText>
      ) : null}
      <Button
        title="Start"
        onPress={() => onStart({ taskId: task.id })}
        loading={starting}
        style={styles.nowAction}
        testID={`start-task-${task.id}`}
      />
    </View>
  );
}

function LaterTaskRow({
  task,
  onStart,
  starting,
}: {
  task: TaskDto;
  onStart: (target?: StartSessionTarget) => void;
  starting: boolean;
}) {
  const meta = taskMeta(task);

  return (
    <View style={styles.laterRow}>
      <View style={styles.taskInfo}>
        <ThemedText variant="body">{task.title}</ThemedText>
        {meta ? (
          <ThemedText variant="small" color="textSecondary">
            {meta}
          </ThemedText>
        ) : null}
      </View>
      <Button
        title="Start"
        variant="ghost"
        onPress={() => onStart({ taskId: task.id })}
        loading={starting}
        testID={`start-task-${task.id}`}
      />
    </View>
  );
}

function ActiveSessionBlock({ session }: { session: NonNullable<ActiveSessionDto> }) {
  const theme = useTheme();
  const router = useRouter();

  return (
    <View
      style={[
        styles.nowBlock,
        {
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.md,
        },
      ]}>
      <ThemedText variant="subtitle">Session running</ThemedText>
      <ThemedText variant="small" color="textSecondary">
        Started at {formatTime(session.startedAt) ?? '—'}
      </ThemedText>
      <Button
        title="Stop"
        onPress={() => router.push(`/complete?sessionId=${session.id}`)}
        style={styles.nowAction}
        testID="stop-session"
      />
    </View>
  );
}

export function TodayScreen() {
  const dashboard = useTodayDashboard();
  const startSession = useStartSession();
  const router = useRouter();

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
          message={dashboard.error instanceof Error ? dashboard.error.message : 'Request failed'}
          onRetry={() => void dashboard.refetch()}
        />
      </Screen>
    );
  }

  const data = dashboard.data;
  const session = data.activeSession;
  const scheduled = data.todayTasks
    .filter(
      (task): task is TaskDto & { scheduledStart: string } => task.scheduledStart !== null,
    )
    .sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  const anytime = data.todayTasks.filter((task) => task.scheduledStart === null);
  const nowTask = scheduled[0] ?? anytime[0] ?? null;
  const laterScheduled = nowTask ? scheduled.filter((task) => task.id !== nowTask.id) : scheduled;
  const laterAnytime = nowTask ? anytime.filter((task) => task.id !== nowTask.id) : anytime;
  const plannedMinutes = data.todayTasks.reduce(
    (total, task) => total + (task.estimatedMinutes ?? 0),
    0,
  );
  const planned = formatMinutes(plannedMinutes);
  const taskCount = data.todayTasks.length;
  const isFirstRun = data.momentum.score === 0;
  const onStart = (target?: StartSessionTarget) => {
    void hapticCommit();
    startSession.mutate(target);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>{greeting().toUpperCase()}</SectionLabel>

        <MomentumView
          score={data.momentum.score}
          weekChange={data.momentum.weekChange}
          streak={data.momentum.streak}
          trend7d={data.momentum.trend7d}
        />

        <View>
          <SectionLabel>Capacity</SectionLabel>
          <ThemedText variant="body">Not enough data yet</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {data.capacity.note}
          </ThemedText>
        </View>

        <Divider />

        <RecoveryCard />

        {session ? (
          <View>
            <SectionLabel>Now</SectionLabel>
            <ActiveSessionBlock session={session} />
          </View>
        ) : null}

        {nowTask && !session ? (
          <View>
            <SectionLabel>Now</SectionLabel>
            <NowTaskBlock task={nowTask} onStart={onStart} starting={startSession.isPending} />
          </View>
        ) : null}

        {laterScheduled.length > 0 ? (
          <View style={styles.group}>
            <SectionLabel>Later</SectionLabel>
            {laterScheduled.map((task, index) => (
              <View key={task.id}>
                {index > 0 ? <Divider /> : null}
                <LaterTaskRow task={task} onStart={onStart} starting={startSession.isPending} />
              </View>
            ))}
          </View>
        ) : null}

        {laterAnytime.length > 0 ? (
          <View style={styles.group}>
            <SectionLabel>Anytime</SectionLabel>
            {laterAnytime.map((task, index) => (
              <View key={task.id}>
                {index > 0 ? <Divider /> : null}
                <LaterTaskRow task={task} onStart={onStart} starting={startSession.isPending} />
              </View>
            ))}
          </View>
        ) : null}

        {!session && !nowTask ? (
          <View style={styles.group}>
            <SectionLabel>Your day</SectionLabel>
            {isFirstRun ? (
              <View style={styles.group}>
                <ThemedText variant="body">
                  Your first session will start building your personal history.
                </ThemedText>
                <Button
                  title="Start first session"
                  onPress={() => onStart()}
                  loading={startSession.isPending}
                  testID="start-first-session"
                />
              </View>
            ) : null}
            <EmptyView title="Nothing scheduled yet" hint="Add tasks to plan your day" />
          </View>
        ) : null}

        {taskCount > 0 ? (
          <View style={styles.group}>
            <SectionLabel>Today</SectionLabel>
            <ThemedText variant="small" color="textSecondary">
              {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
              {planned ? ` · ${planned} planned` : ''}
            </ThemedText>
            <Button
              title="+ Log work"
              variant="ghost"
              onPress={() => router.push('/log')}
              testID="log-work"
            />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm2,
    paddingBottom: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  nowBlock: {
    gap: spacing.sm,
  },
  nowAction: {
    alignSelf: 'stretch',
  },
  laterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    paddingVertical: spacing.sm,
  },
  taskInfo: {
    flex: 1,
    gap: spacing.xs,
  },
});
