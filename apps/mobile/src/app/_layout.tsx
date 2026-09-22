import '@/global.css';

import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Redirect, Slot, ThemeProvider, useSegments } from 'expo-router';
import { useColorScheme } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { LoadingView } from '@/components/ui/states';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/store/auth';

const queryClient = new QueryClient();

function Gate() {
  const status = useAuth((state) => state.status);
  const restore = useAuth((state) => state.restore);
  const segments = useSegments();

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

  const inAuthGroup = segments[0] === '(auth)';
  if (status === 'signedOut' && !inAuthGroup) {
    return <Redirect href="/login" />;
  }
  if (status === 'signedIn' && inAuthGroup) {
    return <Redirect href="/" />;
  }
  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Gate />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
