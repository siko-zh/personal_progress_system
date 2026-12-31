import { t, useTranslation } from '@/lib/i18n';
import '@/global.css';

import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { AppState, Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { PageTitle } from '@/components/page-title';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { ThemedView } from '@/components/themed-view';
import { useWorkspace } from '@/features/profile/use-profile';
import { localLaunchDestination } from '@/features/profile/personalization';
import { listenForNotificationTaps, showNotificationsInForeground, syncNotifications } from '@/notifications';
import { openNotification } from '@/notifications/open-notification';
import { useLocaleStore } from '@/store/locale';
import { useAiSettingsStore } from '@/store/ai-settings';
import { useNotificationSettingsStore } from '@/store/notification-settings';
import { useResolvedScheme, useThemeStore } from '@/store/theme';
import { refreshWidgets } from '@/widgets';

const queryClient = new QueryClient();

// Keeps the splash up while the app font loads.
void SplashScreen.preventAutoHideAsync();

// On native there is no window focus: foregrounding the app is the focus event (web keeps its default).
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handleFocus) => {
    const sub = AppState.addEventListener('change', (state) => {
      handleFocus(state === 'active');
      // Home-screen widgets may be stale or showing the "open the app" card.
      if (state === 'active') {
        void refreshWidgets();
        void syncNotifications();
      }
    });
    return () => sub.remove();
  });
}

const TABS_SCREEN_OPTIONS = { headerShown: false } as const;
const MODALS_SCREEN_OPTIONS = { headerShown: false } as const;

export function RootNavigator() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const workspace = useWorkspace();

  useEffect(() => {
    if (workspace.data) useLocaleStore.setState({ locale: workspace.data.locale });
  }, [workspace.data]);

  const ready = workspace.data ? localLaunchDestination(workspace.data) === 'today' : false;

  useEffect(() => {
    if (!ready) return;
    showNotificationsInForeground();
    return listenForNotificationTaps(openNotification);
  }, [ready]);

  if (workspace.isPending) {
    return (
      <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
        <LoadingView text={t("Loading…")} />
      </ThemedView>
    );
  }

  if (workspace.error || !workspace.data) {
    const inOtherTab = (workspace.error as { code?: string } | null)?.code === 'local_data_in_use';
    return (
      <ThemedView style={{ flex: 1 }}>
        <ErrorView
          message={
            inOtherTab
              ? t('Personal Progress is already open in another tab. Close it and try again.')
              : t('Could not open local data. Your data has not been reset.')
          }
          onRetry={() => void workspace.refetch()}
        />
      </ThemedView>
    );
  }
  return (
    <Stack>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" options={TABS_SCREEN_OPTIONS} />
        <Stack.Screen name="(modals)" options={MODALS_SCREEN_OPTIONS} />
      </Stack.Protected>
      <Stack.Protected guard={!ready}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const scheme = useResolvedScheme();
  const restoreTheme = useThemeStore((state) => state.restore);
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold: require('../../assets/fonts/Nunito_600SemiBold.ttf'),
    Nunito_700Bold: require('../../assets/fonts/Nunito_700Bold.ttf'),
    Nunito_800ExtraBold: require('../../assets/fonts/Nunito_800ExtraBold.ttf'),
    Nunito_900Black: require('../../assets/fonts/Nunito_900Black.ttf'),
  });
  // A failed load still opens the app, with the system font.
  const fontsSettled = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    void restoreTheme();
    void useAiSettingsStore.getState().restore();
    // An unreadable store is retried by the next sync.
    void useNotificationSettingsStore.getState().restore().catch(() => {});
  }, [restoreTheme]);

  useEffect(() => {
    void refreshWidgets();
    void syncNotifications();
  }, []);

  useEffect(() => {
    if (fontsSettled) SplashScreen.hide();
  }, [fontsSettled]);

  if (!fontsSettled) return null;

  return (
    // Gestures such as dragging a Calendar block need the handler root at the top.
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
          <PageTitle />
          <RootNavigator />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
