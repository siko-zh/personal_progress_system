import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { SessionTimer } from '@/components/design';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { useTheme } from '@/hooks/use-theme';
import {
  formatCountdown,
  formatElapsed,
  formatElapsedAsDuration,
  useElapsedSeconds,
} from '@/lib/elapsed';
import {
  useNextSessionPhase,
  usePauseSession,
  useResumeSession,
  useTodayDashboard,
} from './use-today';

export function SessionRunningScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const dashboard = useTodayDashboard();

  if (dashboard.isPending) {
    return (
      <Screen>
        <LoadingView text={t("Loading session…")} />
      </Screen>
    );
  }

  if (dashboard.isError || !dashboard.data) {
    return (
      <Screen>
        <ErrorView
          message={
            dashboard.error instanceof Error ? errorMessage(dashboard.error) : t("Request failed")
          }
          onRetry={() => void dashboard.refetch()}
        />
      </Screen>
    );
  }

  const session = dashboard.data.activeSession;
  if (!session) {
    return (
      <Screen>
        <View style={styles.container}>
          <ThemedText variant="title">{t("No active session")}</ThemedText>
          <ThemedText variant="body" color="textSecondary">{t("Start a habit or task from Today to record effort.")}</ThemedText>
          <Button
            title={t("Back to Today")}
            onPress={() => router.back()}
            testID="session-back-today"
            style={styles.stretch}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <RunningSession session={session} />
    </Screen>
  );
}

function RunningSession({
  session,
}: {
  session: NonNullable<import('./types').ActiveSessionDto>;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const pause = usePauseSession();
  const resume = useResumeSession();
  const nextPhase = useNextSessionPhase();
  const mode = session.focusMode ?? 'SIMPLE';
  const phase = session.currentPhase ?? 'FOCUS';
  const paused = Boolean(session.pausedAt);
  const segmentSeconds = useElapsedSeconds(session.phaseStartedAt ?? session.startedAt);
  const liveSegment = paused ? 0 : segmentSeconds;
  const phaseElapsed = (session.phaseElapsedSeconds ?? 0) + liveSegment;
  const focusedElapsed =
    (session.focusedSeconds ?? 0) + (phase === 'FOCUS' ? liveSegment : 0);
  const title = session.title ?? session.habitTitle ?? session.taskTitle ?? t("Session");
  const focusMinutes = session.focusMinutes ?? 25;
  const shortBreakMinutes = session.shortBreakMinutes ?? 5;
  const longBreakMinutes = session.longBreakMinutes ?? 15;
  const cycles = session.cyclesBeforeLongBreak ?? 4;
  const phaseMinutes =
    phase === 'FOCUS'
      ? focusMinutes
      : phase === 'LONG_BREAK'
        ? longBreakMinutes
        : shortBreakMinutes;
  const remaining = Math.max(0, phaseMinutes * 60 - phaseElapsed);
  const elapsedLabel =
    mode === 'POMODORO' ? formatCountdown(remaining) : formatElapsed(focusedElapsed);
  const ratio =
    mode === 'POMODORO'
      ? phaseElapsed / (phaseMinutes * 60)
      : session.plannedMinutes != null && session.plannedMinutes > 0
        ? focusedElapsed / (session.plannedMinutes * 60)
        : undefined;
  const phaseLabel =
    phase === 'FOCUS'
      ? t('Focus')
      : phase === 'LONG_BREAK'
        ? t('Long break')
        : t('Short break');
  const commandError = pause.error ?? resume.error ?? nextPhase.error;
  const commandPending = pause.isPending || resume.isPending || nextPhase.isPending;

  return (
    <ScrollView
      style={[styles.focusScroll, { backgroundColor: theme.colors.backgroundSunken }]}
      contentContainerStyle={styles.focusField}
      testID="session-running">
      <View style={styles.focusHeader}>
        <ThemedText variant="micro" color="accentPrimary">{t("Focus session")}</ThemedText>
        <ThemedText variant="caption" color="textTertiary">{t("Your effort is being recorded")}</ThemedText>
      </View>

      <SessionTimer
        elapsedLabel={elapsedLabel}
        eyebrow={mode === 'POMODORO' ? t('Pomodoro') : t('Simple timer')}
        clockCaption={
          mode === 'POMODORO'
            ? paused
              ? `${t('Paused')} · ${phaseLabel}`
              : phaseLabel
            : paused
              ? t('Paused')
              : undefined
        }
        cycleLabel={
          mode === 'POMODORO'
            ? t(
                'Focus {{0}} of {{1}}',
                phase === 'FOCUS'
                  ? ((session.completedFocusCycles ?? 0) % cycles) + 1
                  : (((session.completedFocusCycles ?? 1) - 1) % cycles) + 1,
                cycles,
              )
            : undefined
        }
        targetTitle={title}
        goalTitle={session.goalTitle}
        plannedMinutes={session.plannedMinutes}
        ratio={ratio}
        testID="session-timer"
        actions={
          <>
            <Button
              title={paused ? t('Resume') : t('Pause')}
              // When a phase is over, moving on is the main action; a paused timer only resumes.
              variant={!paused && mode === 'POMODORO' && remaining === 0 ? 'secondary' : 'primary'}
              onPress={() =>
                paused ? resume.mutate(session.id) : pause.mutate(session.id)
              }
              loading={pause.isPending || resume.isPending}
              disabled={nextPhase.isPending}
              testID={paused ? 'session-resume' : 'session-pause'}
              fullWidth
            />
            {mode === 'POMODORO' && phase !== 'FOCUS' ? (
              <Button
                title={remaining === 0 ? t('Start next focus') : t('Skip break')}
                variant={remaining === 0 && !paused ? 'primary' : 'secondary'}
                onPress={() => nextPhase.mutate(session.id)}
                loading={nextPhase.isPending}
                disabled={paused || pause.isPending || resume.isPending}
                testID="session-next-phase"
                fullWidth
              />
            ) : null}
            {mode === 'POMODORO' && phase === 'FOCUS' && remaining === 0 ? (
              <Button
                title={t('Start break')}
                variant={paused ? 'secondary' : 'primary'}
                onPress={() => nextPhase.mutate(session.id)}
                loading={nextPhase.isPending}
                disabled={paused || pause.isPending || resume.isPending}
                testID="session-next-phase"
                fullWidth
              />
            ) : null}
            <Button
              title={t("Finish & record result")}
              variant="secondary"
              onPress={() => {
                const params = new URLSearchParams({ sessionId: session.id });
                if (session.taskId) params.set('taskId', session.taskId);
                if (session.habitTitle) params.set('habitTitle', session.habitTitle);
                if (session.taskTitle) params.set('taskTitle', session.taskTitle);
                if (session.title) params.set('sessionTitle', session.title);
                if (session.goalTitle) params.set('goalTitle', session.goalTitle);
                params.set('durationLabel', formatElapsedAsDuration(focusedElapsed));
                params.set('focusedMinutes', String(Math.max(1, Math.floor(focusedElapsed / 60))));
                router.push(`/complete?${params.toString()}`);
              }}
              disabled={commandPending}
              testID="session-finish"
              fullWidth
            />
            <Button
              title={t("Back to Today · timer keeps running")}
              variant="ghost"
              onPress={() => router.back()}
              testID="session-keep-working"
              fullWidth
            />
            {commandError ? (
              <ThemedText variant="small" color="statusError" testID="session-command-error">
                {errorMessage(commandError)}
              </ThemedText>
            ) : null}
          </>
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 12,
    justifyContent: 'center',
  },
  focusScroll: { flex: 1, borderRadius: 24 },
  focusField: { flexGrow: 1, justifyContent: 'center', gap: 16, padding: 16 },
  focusHeader: { gap: 4, alignItems: 'center' },
  stretch: {
    alignSelf: 'stretch',
  },
});
