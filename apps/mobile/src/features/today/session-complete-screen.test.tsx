import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { SessionCompleteScreen } from './session-complete-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => ({
    sessionId: 'session-1',
    taskId: 'task-1',
    habitTitle: 'Study Spring Boot',
    goalTitle: 'Junior Java Backend Developer',
    durationLabel: '52 min',
  }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderComplete() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<SessionCompleteScreen />, { wrapper });
}

describe('SessionCompleteScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it('completes with result and shows contribution moment', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          id: 'session-1',
          status: 'COMPLETED',
          durationMinutes: 52,
          resultNote: 'JWT implemented',
          habitId: 'habit-1',
        }),
      ),
    ) as jest.Mock;

    const { findByText, findByTestId } = await renderComplete();

    fireEvent.changeText(await findByTestId('session-result'), 'JWT implemented');
    fireEvent.press(await findByTestId('session-complete-task'));
    expect(await findByText('52 min')).toBeOnTheScreen();
    fireEvent.press(await findByText('Save contribution'));

    expect(await findByTestId('session-saved-moment')).toBeOnTheScreen();
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByText('+52 min contributed')).toBeOnTheScreen();

    const completes = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions/session-1/complete') && init?.method === 'POST',
    );
    expect(completes.length).toBeGreaterThan(0);
    expect(JSON.parse((completes[0][1]?.body as string) ?? '{}')).toMatchObject({
      resultNote: 'JWT implemented',
      completeTask: true,
    });
    expect(mockBack).not.toHaveBeenCalled();

    fireEvent.press(await findByTestId('session-saved-done'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('discards the session', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(204, null))) as jest.Mock;

    const { findByText } = await renderComplete();

    fireEvent.press(await findByText('Discard session'));

    await findByText('Discard session');
    const abandons = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions/session-1/abandon') && init?.method === 'POST',
    );
    expect(abandons.length).toBeGreaterThan(0);
    expect(mockBack).toHaveBeenCalled();
  });
});
