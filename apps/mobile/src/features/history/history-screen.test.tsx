import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { HistoryScreen } from './history-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const sessionsFixture = [
  {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Kafka consumer',
    title: 'Deep Kafka implementation',
    startedAt: '2026-09-22T10:00:00Z',
    endedAt: '2026-09-22T11:30:00Z',
    durationMinutes: 90,
    focusMode: 'POMODORO',
    completedFocusCycles: 3,
    trackingMethod: 'TIMER',
    resultNote: 'Consumer implemented',
    status: 'COMPLETED',
    createdAt: '2026-09-22T11:30:00Z',
  },
  {
    id: 'session-2',
    taskId: null,
    taskTitle: null,
    startedAt: '2026-09-21T10:00:00Z',
    endedAt: '2026-09-21T10:30:00Z',
    durationMinutes: 30,
    trackingMethod: 'MANUAL',
    resultNote: null,
    status: 'COMPLETED',
    createdAt: '2026-09-21T10:30:00Z',
  },
];

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderHistory() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<HistoryScreen />, { wrapper });
}

describe('HistoryScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, sessionsFixture)),
    ) as jest.Mock;
  });

  it('renders sessions with results', async () => {
    const { findByText } = await renderHistory();

    expect(await findByText('History')).toBeOnTheScreen();
    expect(await findByText('Deep Kafka implementation')).toBeOnTheScreen();
    expect(await findByText(/Pomodoro · 3 focus cycles/)).toBeOnTheScreen();
    expect(await findByText('→ Consumer implemented')).toBeOnTheScreen();
    expect(await findByText('No target')).toBeOnTheScreen();
    expect(await findByText(/Manual/)).toBeOnTheScreen();
  });

  it('shows an empty state without sessions', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, []))) as jest.Mock;

    const { findByText, findByTestId } = await renderHistory();

    expect(await findByText('No sessions yet')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('log-work-empty'));

    expect(mockPush).toHaveBeenCalledWith('/log');
  });

  it('shows an error with retry on failure', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(500, { code: 'internal' })),
    ) as jest.Mock;

    const { findByText } = await renderHistory();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
