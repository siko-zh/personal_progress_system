import '@/global.css';

import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { LoadingView } from '@/components/ui/states';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/store/auth';
import { useResolvedScheme, useThemeStore } from '@/store/theme';

const queryClient = new QueryClient();

const AUTH_SCREEN_OPTIONS = { headerShown: false } as const;
const TABS_SCREEN_OPTIONS = { headerShown: false } as const;

function RootNavigator() {
  const status = useAuth((state) => state.status);
  const restore = useAuth((state) => state.restore);

  useEffect(() => {
    void restore();
  }, [restore]);

  if (status === 'loading') {
    return (
      <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
        <LoadingView text="Loading…" />
      </ThemedView>
    );
  }

  return (
    <Stack>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(tabs)" options={TABS_SCREEN_OPTIONS} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)" options={AUTH_SCREEN_OPTIONS} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useResolvedScheme();
  const restoreTheme = useThemeStore((state) => state.restore);

  useEffect(() => {
    void restoreTheme();
  }, [restoreTheme]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <RootNavigator />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
