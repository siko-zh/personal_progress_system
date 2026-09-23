import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyView, ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useSessions } from './use-history';
import type { WorkSessionListItemDto } from './types';

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${day}, ${hours}:${minutes}`;
}

function formatDuration(minutes: number | null): string {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function SessionRow({ session }: { session: WorkSessionListItemDto }) {
  return (
    <Card>
      <ThemedText variant="subtitle">{session.taskTitle ?? 'No task'}</ThemedText>
      <ThemedText variant="small" color="textSecondary">
        {formatDateTime(session.startedAt)} · {formatDuration(session.durationMinutes)} ·{' '}
        {session.status}
        {session.trackingMethod === 'MANUAL' ? ' · Manual' : ''}
      </ThemedText>
      {session.resultNote ? (
        <ThemedText variant="body" style={styles.note}>
          → {session.resultNote}
        </ThemedText>
      ) : null}
    </Card>
  );
}

export function HistoryScreen() {
  const sessions = useSessions();
  const router = useRouter();

  if (sessions.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  if (sessions.isError) {
    return (
      <Screen>
        <ErrorView
          message={sessions.error instanceof Error ? sessions.error.message : 'Request failed'}
          onRetry={() => void sessions.refetch()}
        />
      </Screen>
    );
  }

  if (!sessions.data || sessions.data.length === 0) {
    return (
      <Screen>
        <EmptyView title="No sessions yet" hint="Start a timer or log work manually" />
        <Button
          title="+ Log work"
          variant="secondary"
          onPress={() => router.push('/log')}
          testID="log-work-empty"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.header}>
          <View>
            <ThemedText variant="title">History</ThemedText>
            <ThemedText variant="small" color="textSecondary">
              What you have actually done
            </ThemedText>
          </View>
          <Button
            title="+ Log"
            variant="ghost"
            onPress={() => router.push('/log')}
            testID="log-work"
          />
        </View>
        {sessions.data.map((session) => (
          <SessionRow key={session.id} session={session} />
        ))}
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
  note: {
    marginTop: 4,
  },
});
