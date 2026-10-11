import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { FocusCreateScreen } from './focus-create-screen';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

const task = {
  id: 'task-1',
  areaId: null,
  title: 'Implement focus mode',
  status: 'OPEN',
  estimatedMinutes: 50,
  skipReason: null,
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderScreen() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...(await render(<FocusCreateScreen />, { wrapper })), client };
}

describe('FocusCreateScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url.includes('/habits?active=true')) return Promise.resolve(jsonResponse(200, []));
      if (url.endsWith('/tasks')) return Promise.resolve(jsonResponse(200, [task]));
      if (url.endsWith('/work-sessions') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(201, { id: 'session-1', status: 'RUNNING' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;
  });

  it('starts a linked Pomodoro with configurable durations', async () => {
    const { findByTestId, client, unmount } = await renderScreen();

    fireEvent.press(await findByTestId('focus-mode-pomodoro'));
    fireEvent.press(await findByTestId('focus-task-task-1'));
    fireEvent.changeText(await findByTestId('focus-title'), 'Deep implementation');
    fireEvent.changeText(await findByTestId('focus-block-minutes'), '30');
    fireEvent.press(await findByTestId('focus-start'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/session'));
    const starts = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions') && init?.method === 'POST',
    );
    expect(starts).toHaveLength(1);
    expect(JSON.parse((starts[0][1]?.body as string) ?? '{}')).toEqual({
      taskId: 'task-1',
      habitId: null,
      title: 'Deep implementation',
      mode: 'POMODORO',
      plannedMinutes: 25,
      focusMinutes: 30,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      cyclesBeforeLongBreak: 4,
    });

    unmount();
    client.clear();
  });

  it('rejects invalid duration values before calling the API', async () => {
    const { findByTestId, findByText, client, unmount } = await renderScreen();

    fireEvent.changeText(await findByTestId('focus-planned'), '0');
    fireEvent.press(await findByTestId('focus-start'));

    expect(await findByText('Enter valid focus durations')).toBeOnTheScreen();
    expect(
      (globalThis.fetch as jest.Mock).mock.calls.some(
        ([url, init]: [string, RequestInit | undefined]) =>
          url.endsWith('/work-sessions') && init?.method === 'POST',
      ),
    ).toBe(false);

    unmount();
    client.clear();
  });
});
