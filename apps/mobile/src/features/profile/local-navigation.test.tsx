import type { ReactNode } from 'react';
import { fireEvent } from '@testing-library/react-native';
import { RootNavigator } from '@/app/_layout';
import { setupTestLocalData, failLocalData, restoreLocalData } from '@/local-data/testing/native-mock';
import { renderWithClient } from '@/testing/render';
import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';

jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  const { View, Text } = jest.requireActual('react-native');
  const Stack = ({ children }: { children: ReactNode }) => React.createElement(View, null, children);
  Stack.Protected = function Protected({ guard, children }: { guard: boolean; children: ReactNode }) { return guard ? children : null; };
  Stack.Screen = function StackScreen({ name }: { name: string }) { return React.createElement(Text, null, name); };
  return { Stack, ThemeProvider: View, DarkTheme: {}, DefaultTheme: {} };
});

describe('local launch gate', () => {
  beforeEach(() => { useLocaleStore.setState({ locale: 'en' }); useAuth.setState({ status: 'signedOut', accessToken: null, refreshToken: null }); });

  it('opens only optional onboarding for a clean install without auth', async () => {
    await setupTestLocalData({ onboarded: false });
    const screen = await renderWithClient(<RootNavigator />);
    expect(await screen.findByText('onboarding')).toBeOnTheScreen();
    expect(screen.queryByText('(auth)')).toBeNull();
    expect(screen.queryByText('(tabs)')).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('opens Today/tabs on returning launch even with no tokens and restores local language', async () => {
    await setupTestLocalData({ locale: 'ru' });
    const screen = await renderWithClient(<RootNavigator />);
    expect(await screen.findByText('(tabs)')).toBeOnTheScreen();
    expect(screen.queryByText('(auth)')).toBeNull();
    expect(screen.queryByText('onboarding')).toBeNull();
    expect(useLocaleStore.getState().locale).toBe('ru');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('allows retry after an open failure without creating a different workspace', async () => {
    const data = await setupTestLocalData();
    const before = await data.repositories.workspace.get();
    failLocalData();
    const screen = await renderWithClient(<RootNavigator />);
    expect(await screen.findByText('Could not open local data. Your data has not been reset.')).toBeOnTheScreen();
    restoreLocalData();
    await fireEvent.press(screen.getByText('Try again'));
    expect(await screen.findByText('(tabs)')).toBeOnTheScreen();
    expect(await data.repositories.workspace.get()).toEqual(before);
  });
});
