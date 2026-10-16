import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { ActionRow } from '@/components/ui/action-row';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SheetScreen } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { useTheme } from '@/hooks/use-theme';
import { formatLocalDate } from '@/lib/date';
import { hapticCommit, hapticSuccess } from '@/lib/haptics';
import { errorMessage, useTranslation } from '@/lib/i18n';
import { minutesOfDay, timeOfDay } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';
import type { PlacementOptionDto } from './types';
import { usePlaceAction, usePlacementOptions } from './use-planning';

/**
 * "What goes at 18:00?" — opened by tapping an empty spot of the Calendar day
 * (CAL006). Puts a habit or a task without a time there, keeping its length.
 */
export function PlaceActionScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { date, time } = useLocalSearchParams<{ date: string; time: string }>();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const options = usePlacementOptions();
  const place = usePlaceAction();

  if (options.isPending) {
    return (
      <Screen>
        <LoadingView />
      </Screen>
    );
  }
  if (options.isError) {
    return (
      <Screen>
        <ErrorView
          message={options.error instanceof Error ? errorMessage(options.error) : copy.requestFailed}
          onRetry={() => void options.refetch()}
        />
      </Screen>
    );
  }

  const habits = options.data.filter((option) => option.kind === 'habit');
  const tasks = options.data.filter((option) => option.kind === 'task');
  const until = (minutes: number) => timeOfDay(Math.min(minutesOfDay(time) + minutes, 24 * 60));

  const onPick = (option: PlacementOptionDto) => {
    void hapticCommit();
    place.mutate(
      { ...(option.kind === 'habit' ? { habitId: option.id } : { taskId: option.id }), date, startTime: time },
      {
        onSuccess: () => {
          void hapticSuccess();
          router.back();
        },
      },
    );
  };

  const row = (option: PlacementOptionDto) => (
    <ActionRow
      key={`${option.kind}-${option.id}`}
      title={option.title}
      description={copy.untilTime(option.minutes, until(option.minutes))}
      disabled={place.isPending}
      onPress={() => onPick(option)}
      trailing={<Ionicons name="add-circle-outline" size={22} color={theme.colors.accentPrimary} />}
      testID={`place-${option.kind}-${option.id}`}
    />
  );

  return (
    <SheetScreen
      eyebrow={copy.plan}
      title={copy.whatAt(time)}
      description={formatLocalDate(date, { weekday: 'long' })}
      testID="place-action"
      footer={<Button title={copy.cancel} variant="ghost" onPress={() => router.back()} fullWidth />}>
      {place.isError ? (
        <ThemedText variant="small" color="statusError" accessibilityLiveRegion="polite" testID="place-error">
          {place.error instanceof Error ? errorMessage(place.error) : copy.couldNotPlace}
        </ThemedText>
      ) : null}
      {habits.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={copy.habitsSection} />
          {habits.map(row)}
        </View>
      ) : null}
      {tasks.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={copy.tasksSection} />
          {tasks.map(row)}
        </View>
      ) : null}
      {options.data.length === 0 ? (
        <View style={styles.group} testID="place-empty">
          <ThemedText variant="body" color="textSecondary">{copy.nothingToPlace}</ThemedText>
          <Button title={copy.newHabit} variant="secondary" onPress={() => router.replace('/habits/new' as Href)} />
          <Button title={copy.newTask} variant="ghost" onPress={() => router.replace('/tasks/new' as Href)} />
        </View>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
});
