import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ActionRow } from '@/components/ui/action-row';
import { SheetScreen } from '@/components/ui/sheet';
import { useAiAssistantAvailable } from '@/features/ai/availability';
import { useTheme } from '@/hooks/use-theme';
import { hapticCommit } from '@/lib/haptics';
import { t, useTranslation } from '@/lib/i18n';

type QuickActionProps = {
  title: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  emphasized?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID: string;
};

function QuickAction({
  title,
  detail,
  icon,
  emphasized = false,
  disabled = false,
  onPress,
  testID,
}: QuickActionProps) {
  const theme = useTheme();

  return (
    <ActionRow
      title={title}
      description={detail}
      accessibilityHint={detail}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      tone={emphasized ? 'accent' : 'default'}
      leading={
        <Ionicons
          name={icon}
          size={20}
          color={emphasized ? theme.colors.accentContrast : theme.colors.accentPrimary}
        />
      }
      trailing={<Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />}
    />
  );
}

export function QuickAddScreen() {
  "use no memo"; // Copy follows the current locale.
  const aiAvailable = useAiAssistantAvailable();
  useTranslation();
  const router = useRouter();

  const act = (action: () => void) => {
    void hapticCommit();
    action();
  };

  return (
    <SheetScreen
      eyebrow={t('Quick add')}
      title={t('Start now or put work on the plan.')}>
      <View style={styles.actions}>
        <QuickAction
          title={t('Start Focus Session')}
          detail={t('Choose Simple or Pomodoro')}
          icon="play"
          emphasized
          onPress={() => act(() => router.push('/focus/new' as Href))}
          testID="quick-start-focus"
        />
        <QuickAction
          title={t('Log work')}
          detail={t('Add work you did without the timer')}
          icon="create-outline"
          onPress={() => act(() => router.push('/log' as Href))}
          testID="quick-log-work"
        />
        {aiAvailable ? (
          <QuickAction
            title={t('Assistant')}
            detail={t('Ask in your own words: a habit, free time, a plan')}
            icon="sparkles-outline"
            onPress={() => act(() => router.push('/assistant' as Href))}
            testID="quick-assistant"
          />
        ) : null}
        <QuickAction
          title={t('Add habit')}
          detail={t('A small regular action in a track')}
          icon="repeat-outline"
          onPress={() => act(() => router.push('/habits/new' as Href))}
          testID="quick-add-habit"
        />
        <QuickAction
          title={t('Add Task')}
          detail={t('Capture the next concrete action')}
          icon="checkmark-circle-outline"
          onPress={() => act(() => router.push('/tasks/new' as Href))}
          testID="quick-add-task"
        />
        <QuickAction
          title={t('Schedule Focus Session')}
          detail={t('Choose work and a free window in Calendar')}
          icon="time-outline"
          onPress={() => act(() => router.dismissTo('/calendar' as Href))}
          testID="quick-schedule-focus"
        />
        <QuickAction
          title={t('Add busy time')}
          detail={t('Work, classes, a meeting')}
          icon="calendar-outline"
          onPress={() => act(() => router.push('/planner/commitment'))}
          testID="quick-add-event"
        />
        <QuickAction
          title={t('Week schedule')}
          detail={t('Free and busy time by weekday')}
          icon="hourglass-outline"
          onPress={() => act(() => router.push('/schedule'))}
          testID="quick-ask-pps"
        />
      </View>

    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 12,
  },
});
