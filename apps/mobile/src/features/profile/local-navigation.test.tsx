import type { ReactNode } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { AppState } from 'react-native';
import RootLayout, { RootNavigator } from '@/app/_layout';
import { refreshWidgets } from '@/widgets';
import { setupTestLocalData, failLocalData, restoreLocalData } from '@/local-data/testing/native-mock';
import { renderWithClient } from '@/testing/render';
import { useLocaleStore } from '@/store/locale';

jest.mock('@/widgets', () => ({ refreshWidgets: jest.fn(async () => {}) }));
// Fonts still loading: RootLayout renders nothing but its effects run.
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [false, null] }));

jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  const { View, Text } = jest.requireActual('react-native');
  const Stack = ({ children }: { children: ReactNode }) => React.createElement(View, null, children);
  Stack.Protected = function Protected({ guard, children }: { guard: boolean; children: ReactNode }) { return guard ? children : null; };
  Stack.Screen = function StackScreen({ name }: { name: string }) { return React.createElement(Text, null, name); };
  return { Stack, ThemeProvider: View, DarkTheme: {}, DefaultTheme: {} };
});

// Registered when _layout was imported; later tests add copies through react-query.
const onImport = jest.mocked(AppState.addEventListener).mock.calls.filter(([type]) => type === 'change');

describe('local launch gate', () => {
  beforeEach(() => { useLocaleStore.setState({ locale: 'en' }); });

  it('opens only optional onboarding for a clean install without auth', async () => {
    await setupTestLocalData({ onboarded: false });
    const screen = await renderWithClient(<RootNavigator />);
    expect(await screen.findByText('onboarding')).toBeOnTheScreen();
    expect(screen.queryByText('(auth)')).toBeNull();
    expect(screen.queryByText('(tabs)')).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('opens Today/tabs on returning launch without an account and restores local language', async () => {
    await setupTestLocalData({ locale: 'ru' });
    const screen = await renderWithClient(<RootNavigator />);
    expect(await screen.findByText('(tabs)')).toBeOnTheScreen();
    expect(screen.queryByText('(auth)')).toBeNull();
    expect(screen.queryByText('onboarding')).toBeNull();
    expect(useLocaleStore.getState().locale).toBe('ru');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('redraws the home-screen widgets on launch and on every return to the app', async () => {
    jest.mocked(refreshWidgets).mockClear();

    await render(<RootLayout />);
    expect(refreshWidgets).toHaveBeenCalledTimes(1);

    expect(onImport).toHaveLength(1);
    const [, listener] = onImport[0];
    listener('background');
    expect(refreshWidgets).toHaveBeenCalledTimes(1);
    listener('active');
    expect(refreshWidgets).toHaveBeenCalledTimes(2);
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
