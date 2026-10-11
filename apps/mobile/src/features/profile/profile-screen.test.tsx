import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { useThemeStore } from '@/store/theme';
import { ProfileScreen } from './profile-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

const profileFixture = {
  id: 'profile-1',
  userId: 'user-1',
  displayName: 'Serik',
  planningMode: 'ASSISTED',
  preferredFeedbackStyle: null,
  defaultSessionLengths: null,
  defaultMinimumEffort: null,
  createdAt: '2026-09-01T00:00:00Z',
  updatedAt: '2026-09-01T00:00:00Z',
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderProfile() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ProfileScreen />, { wrapper });
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useThemeStore.setState({ mode: 'system' });
    useLocaleStore.setState({ locale: 'en' });
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.endsWith('/goals')) {
        return Promise.resolve(jsonResponse(200, [{ id: 'goal-1' }, { id: 'goal-2' }]));
      }
      if (url.includes('/habits?active=true')) {
        return Promise.resolve(jsonResponse(200, [{ id: 'habit-1' }]));
      }
      return Promise.resolve(jsonResponse(200, profileFixture));
    }) as jest.Mock;
  });

  it('renders profile with preferences', async () => {
    const { findByText } = await renderProfile();

    expect(await findByText('Serik')).toBeOnTheScreen();
    expect(await findByText('Assisted')).toBeOnTheScreen();
    expect(await findByText('Sign out')).toBeOnTheScreen();
  });

  it('shows system counts', async () => {
    const { findByText } = await renderProfile();

    expect(await findByText('Goals')).toBeOnTheScreen();
    expect(await findByText('Habits')).toBeOnTheScreen();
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
    expect(await findByText('С подсказками')).toBeOnTheScreen();
    expect(await findByText('Светлая')).toBeOnTheScreen();
    expect(await findByText('Serik')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('language-en'));
    expect(await findByText('Appearance')).toBeOnTheScreen();
  });

  it('signs out on button press', async () => {
    const { findByText } = await renderProfile();

    fireEvent.press(await findByText('Sign out'));

    await waitFor(() => expect(useAuth.getState().status).toBe('signedOut'));
  });

  it('shows an error with retry on failure', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(500, { code: 'internal' })),
    ) as jest.Mock;

    const { findByText } = await renderProfile();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
