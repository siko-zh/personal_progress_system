import { t, useTranslation } from '@/lib/i18n';
import '@/global.css';

import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { LoadingView } from '@/components/ui/states';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { useResolvedScheme, useThemeStore } from '@/store/theme';

const queryClient = new QueryClient();

const AUTH_SCREEN_OPTIONS = { headerShown: false } as const;
const TABS_SCREEN_OPTIONS = { headerShown: false } as const;
const MODALS_SCREEN_OPTIONS = { headerShown: false } as const;

function RootNavigator() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const status = useAuth((state) => state.status);
  const restore = useAuth((state) => state.restore);

  useEffect(() => {
    void restore();
  }, [restore]);

  if (status === 'loading') {
    return (
      <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
        <LoadingView text={t("Loading…")} />
      </ThemedView>
    );
  }

  return (
    <Stack>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(tabs)" options={TABS_SCREEN_OPTIONS} />
        <Stack.Screen name="(modals)" options={MODALS_SCREEN_OPTIONS} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)" options={AUTH_SCREEN_OPTIONS} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const scheme = useResolvedScheme();
  const restoreTheme = useThemeStore((state) => state.restore);
  const restoreLocale = useLocaleStore((state) => state.restore);

  useEffect(() => {
    void restoreTheme();
    void restoreLocale();
  }, [restoreLocale, restoreTheme]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <RootNavigator />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
