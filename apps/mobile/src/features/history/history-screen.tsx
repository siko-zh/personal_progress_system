import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { EmptyView, ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { SectionLabel } from '@/components/section-label';
import { useTheme } from '@/hooks/use-theme';
import { formatLocalDate } from '@/lib/date';
import { useSessions } from './use-history';
import type { WorkSessionListItemDto } from './types';

/** Local calendar day and time of an instant on this device. */
function localParts(iso: string): { day: string; time: string } {
  const date = new Date(iso);
  const pad = (value: number) => value.toString().padStart(2, '0');
  return {
    day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return t("{{0}}m", minutes);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? t("{{0}}h", hours) : t("{{0}}h {{1}}m", hours, rest);
}

function SessionRow({ session }: { session: WorkSessionListItemDto }) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const target = session.title ?? session.habitTitle ?? session.taskTitle ?? t("No target");
  const pomodoro =
    session.focusMode === 'POMODORO'
      ? ` · ${t('Pomodoro')} · ${t('{{0}} focus cycles', session.completedFocusCycles ?? 0)}`
      : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={target}
      onPress={() => router.push({ pathname: '/session-edit', params: { id: session.id } })}
      style={({ pressed }) => [styles.row, { borderColor: theme.colors.separator }, pressed && styles.pressed]}
      testID={`history-session-${session.id}`}>
      <View style={styles.rowCopy}>
        <ThemedText variant="subtitle">{target}</ThemedText>
        <ThemedText variant="small" color="textSecondary">
          {localParts(session.startedAt).time} · {formatDuration(session.durationMinutes)}
          {session.goalTitle ? ` · ${session.goalTitle}` : ''}
          {pomodoro}
        </ThemedText>
        {session.resultNote ? (
          <ThemedText variant="body" style={styles.note}>
            → {session.resultNote}
          </ThemedText>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
    </Pressable>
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

  // Only finished work is history; a running timer lives on Today, an abandoned one was deleted.
  const finished = (sessions.data ?? []).filter((session) => session.status === 'COMPLETED');
  const days: { day: string; items: WorkSessionListItemDto[]; minutes: number }[] = [];
  for (const session of finished) {
    const { day } = localParts(session.startedAt);
    const group = days.at(-1)?.day === day ? days.at(-1)! : (days.push({ day, items: [], minutes: 0 }), days.at(-1)!);
    group.items.push(session);
    group.minutes += session.durationMinutes ?? 0;
  }

  if (finished.length === 0) {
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
        <BackButton />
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
        <ThemedText variant="small" color="textSecondary">{t('Tap a record to correct or delete it.')}</ThemedText>
        {days.map(({ day, items, minutes }) => (
          <View key={day} style={styles.day}>
            <SectionLabel>{`${formatLocalDate(day, { weekday: 'long' })} · ${formatDuration(minutes)}`}</SectionLabel>
            {items.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))}
          </View>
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
  day: { gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowCopy: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
});
