import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { useThemeStore } from '@/store/theme';
import { ProfileScreen } from './profile-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

async function renderProfile() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ProfileScreen />, { wrapper });
}

describe('ProfileScreen', () => {
  beforeEach(async () => {
    mockPush.mockClear();
    const data = await setupTestLocalData();
    await data.repositories.workspace.update({ profile: { displayName: 'Serik', planningMode: 'ASSISTED' } });
    await data.repositories.planning.createGoal({ title: 'Learn' });
    useThemeStore.setState({ mode: 'system' });
    useLocaleStore.setState({ locale: 'en' });
  });

  it('renders profile with preferences', async () => {
    const { findByText, queryByText } = await renderProfile();

    expect(await findByText('Serik')).toBeOnTheScreen();
    // The saved planning mode is kept but not shown: it changes nothing yet.
    expect(queryByText('Assisted')).toBeNull();
    expect(queryByText('Planning mode')).toBeNull();
    expect(queryByText('Sign out')).toBeNull();
    expect(await findByText('Your data stays on this device.')).toBeOnTheScreen();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('shows system counts and opens the tracks from their count', async () => {
    const { findByText, findByTestId } = await renderProfile();

    expect(await findByText('Tracks ›')).toBeOnTheScreen();
    expect(await findByText('Habits')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('profile-open-tracks'));
    expect(mockPush).toHaveBeenCalledWith('/goals');
  });

  it('switches the theme mode', async () => {
    const { findByTestId } = await renderProfile();

    fireEvent.press(await findByTestId('theme-dark'));

    await waitFor(() => expect(useThemeStore.getState().mode).toBe('dark'));
  });

  it('switches the whole profile immediately and preserves user content', async () => {
    const { findByTestId, findByText } = await renderProfile();

    fireEvent.press(await findByTestId('language-ru'));

    await waitFor(() => expect(useLocaleStore.getState().locale).toBe('ru'));
    expect(await findByText('Оформление')).toBeOnTheScreen();
    expect(await findByText('Расписание недели')).toBeOnTheScreen();
    expect(await findByText('Светлая')).toBeOnTheScreen();
    expect(await findByText('Serik')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('language-en'));
    expect(await findByText('Appearance')).toBeOnTheScreen();
  });

  it('opens editable personalization', async () => {
    const { findByTestId } = await renderProfile();
    fireEvent.press(await findByTestId('open-personalization'));
    expect(mockPush).toHaveBeenCalledWith('/personalization');
  });

  it('shows an error with retry on failure', async () => {
    failLocalData();

    const { findByText } = await renderProfile();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
