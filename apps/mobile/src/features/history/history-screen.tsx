import { t, useTranslation, enumLabel, errorMessage, currentLocaleTag } from '@/lib/i18n';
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
  const day = date.toLocaleDateString(currentLocaleTag(), { month: 'short', day: 'numeric' });
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${day}, ${hours}:${minutes}`;
}

function formatDuration(minutes: number | null): string {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return t("{{0}}m", minutes);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? t("{{0}}h", hours) : t("{{0}}h {{1}}m", hours, rest);
}

function SessionRow({ session }: { session: WorkSessionListItemDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const target = session.title ?? session.habitTitle ?? session.taskTitle ?? t("No target");
  const contribution = session.goalTitle ? ` → ${session.goalTitle}` : '';
  const pomodoro =
    session.focusMode === 'POMODORO'
      ? ` · ${t('Pomodoro')} · ${t('{{0}} focus cycles', session.completedFocusCycles ?? 0)}`
      : '';

  return (
    <Card>
      <ThemedText variant="subtitle">{target}</ThemedText>
      <ThemedText variant="small" color="textSecondary">
        {formatDateTime(session.startedAt)} · {formatDuration(session.durationMinutes)} ·{' '}
        {enumLabel(session.status)}
        {session.trackingMethod === 'MANUAL' ? t(" · Manual") : ''}
        {pomodoro}
        {contribution}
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
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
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
          message={sessions.error instanceof Error ? errorMessage(sessions.error) : t("Request failed")}
          onRetry={() => void sessions.refetch()}
        />
      </Screen>
    );
  }

  if (!sessions.data || sessions.data.length === 0) {
    return (
      <Screen>
        <EmptyView
          title={t("No sessions yet")}
          hint={t("Start a habit session or log work — results land here with the track they fed.")}
        />
        <Button
          title={t("+ Log work")}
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
            <ThemedText variant="title">{t("History")}</ThemedText>
            <ThemedText variant="small" color="textSecondary">{t("What you have actually done")}</ThemedText>
          </View>
          <Button
            title={t("+ Log")}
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
    gap: 16,
    paddingBottom: 24,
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
