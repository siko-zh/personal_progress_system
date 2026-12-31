import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SheetScreen } from '@/components/ui/sheet';
import { StepperField } from '@/components/ui/stepper-field';
import { TIME_PATTERN, TimeField } from '@/components/ui/time-field';
import { useTheme } from '@/hooks/use-theme';
import { t, useTranslation } from '@/lib/i18n';
import {
  getNotificationPermission,
  requestNotificationPermission,
  syncNotifications,
  type NotificationPermission,
} from '@/notifications';
import { isQuietTime } from '@/notifications/plan-notifications';
import {
  MAX_DAILY_LIMIT,
  useNotificationSettingsStore,
  type NotificationSettings,
} from '@/store/notification-settings';

type Kind = 'planStart' | 'focusEnd' | 'eveningHabits';
type TimeKey = 'eveningTime' | 'quietStart' | 'quietEnd';

function KindRow({
  title,
  description,
  value,
  onChange,
  testID,
}: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID: string;
}) {
  const theme = useTheme();
  // React Native Web colours the thumb of a switched-on Switch with its own prop.
  const webThumb = Platform.OS === 'web' ? { activeThumbColor: theme.colors.accentHeroText } : {};
  return (
    <Pressable accessible={false} focusable={false} onPress={() => onChange(!value)} style={styles.kind}>
      <View style={styles.copy}>
        <ThemedText variant="headline">{title}</ThemedText>
        <ThemedText variant="small" color="textSecondary">{description}</ThemedText>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={title}
        trackColor={{ false: theme.colors.separator, true: theme.colors.accentPrimary }}
        // White in both themes, so the thumb shows on the dark track too.
        thumbColor={theme.colors.accentHeroText}
        testID={testID}
        {...webThumb}
      />
    </Pressable>
  );
}

/** Local notification switches, quiet hours and daily limit (spec §23.1); saved at once. */
export function NotificationSettingsScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const settings = useNotificationSettingsStore((state) => state.settings);
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [refused, setRefused] = useState(false);
  const [times, setTimes] = useState<Partial<Record<TimeKey, string>>>({});
  const [limit, setLimit] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // A failed check in the background changes nothing on screen.
    const check = () => void getNotificationPermission().then(setPermission).catch(() => {});
    void useNotificationSettingsStore.getState().restore().catch(() => {});
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const save = async (patch: Partial<NotificationSettings>) => {
    setError(null);
    try {
      // Never write over settings that could not be read.
      await useNotificationSettingsStore.getState().restore();
      const store = useNotificationSettingsStore.getState();
      await store.save({ ...store.settings, ...patch });
      await syncNotifications();
    } catch {
      setError(t('Could not complete the operation. Try again.'));
      // The schedule follows the settings that were put back.
      await syncNotifications();
    }
  };

  const toggle = async (kind: Kind, value: boolean) => {
    if (value) {
      setError(null);
      try {
        let granted = await getNotificationPermission();
        if (granted !== 'granted' && granted !== 'unavailable') granted = await requestNotificationPermission();
        setPermission(granted);
        if (granted !== 'granted' && granted !== 'unavailable') {
          setRefused(true);
          return;
        }
      } catch {
        setError(t('Could not complete the operation. Try again.'));
        return;
      }
    }
    await save({
      [kind]: value,
      ...(kind === 'planStart' && value ? { planStartSince: new Date().toISOString() } : {}),
    });
  };

  const timeField = (key: TimeKey, label: string, compact = false) => {
    const value = times[key] ?? settings[key];
    return (
      <TimeField
        label={label}
        value={value}
        compact={compact}
        error={TIME_PATTERN.test(value) ? undefined : t('Use HH:mm')}
        onChangeText={(next) => {
          setTimes((current) => ({ ...current, [key]: next }));
          if (TIME_PATTERN.test(next)) void save({ [key]: next });
        }}
        testID={`notifications-${key}`}
      />
    );
  };

  const validLimit = (text: string) => /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= MAX_DAILY_LIMIT;
  const limitText = limit ?? String(settings.dailyLimit);
  const anyKind = settings.planStart || settings.focusEnd || settings.eveningHabits;
  const blocked = (permission === 'denied' || permission === 'undetermined') && (anyKind || refused);

  return (
    <SheetScreen
      title={t('Notifications')}
      description={t('The phone shows them by itself: no server, account or network.')}
      testID="notification-settings"
      footer={<Button title={t('Close')} variant="ghost" onPress={() => router.back()} fullWidth />}>
      {Platform.OS === 'web' ? (
        <ThemedText variant="small" color="textSecondary">
          {t('Notifications arrive only in the app on your phone.')}
        </ThemedText>
      ) : null}
      {blocked ? (
        <Card tone="accent" testID="notifications-blocked">
          <ThemedText variant="small" accessibilityLiveRegion="polite">
            {t('The phone does not allow this app to show notifications. You can allow it in the phone settings.')}
          </ThemedText>
          <Button title={t('Open phone settings')} variant="secondary" onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}
      <Card>
        <KindRow
          title={t('Action start')}
          description={t('10 minutes before, following the plan for the day')}
          value={settings.planStart}
          onChange={(value) => void toggle('planStart', value)}
          testID="notifications-planStart"
        />
        <KindRow
          title={t('End of focus')}
          description={t('When the session time is up')}
          value={settings.focusEnd}
          onChange={(value) => void toggle('focusEnd', value)}
          testID="notifications-focusEnd"
        />
        <KindRow
          title={t('Habits in the evening')}
          description={t('Once, and only if something is still open')}
          value={settings.eveningHabits}
          onChange={(value) => void toggle('eveningHabits', value)}
          testID="notifications-eveningHabits"
        />
      </Card>
      {settings.eveningHabits ? timeField('eveningTime', t('Evening reminder time')) : null}
      {settings.eveningHabits && isQuietTime(settings.eveningTime, settings) ? (
        <ThemedText variant="small" color="textSecondary" testID="notifications-quiet-warning">
          {t('This time is within quiet hours, so the evening reminder will not arrive.')}
        </ThemedText>
      ) : null}
      {settings.planStart || settings.eveningHabits ? (
        <>
          <ThemedText variant="headline">{t('Quiet hours')}</ThemedText>
          <View style={styles.pair}>
            <View style={styles.copy}>{timeField('quietStart', t('From'), true)}</View>
            <View style={styles.copy}>{timeField('quietEnd', t('Until'), true)}</View>
          </View>
          <StepperField
            label={t('At most per day')}
            value={limitText}
            min={1}
            max={MAX_DAILY_LIMIT}
            error={validLimit(limitText) ? undefined : t('Enter a number from 1 to 20')}
            onChangeText={(next) => {
              setLimit(next);
              if (validLimit(next)) void save({ dailyLimit: Number(next) });
            }}
            testID="notifications-limit"
          />
          {settings.focusEnd ? (
            <ThemedText variant="small" color="textSecondary">
              {t('Quiet hours and the limit do not apply to the end of focus: you start it yourself.')}
            </ThemedText>
          ) : null}
        </>
      ) : null}
      <ThemedText variant="caption" color="textTertiary">
        {t('If notifications come late, allow the app to work in the background in the phone settings.')}
      </ThemedText>
      {error ? (
        <ThemedText variant="small" color="statusError" accessibilityLiveRegion="polite">{error}</ThemedText>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  kind: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1 },
  pair: { flexDirection: 'row', gap: 12 },
});
