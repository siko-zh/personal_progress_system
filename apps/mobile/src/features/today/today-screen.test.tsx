import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { TodayScreen } from './today-screen';
import type { DashboardTodayDto } from './types';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const dashboardFixture: DashboardTodayDto = {
  date: '2026-09-22',
  momentum: { score: 62, weekChange: 5, streak: 3, trend7d: 58.1 },
  todayTasks: [
    {
      id: 'task-1',
      userId: 'user-1',
      areaId: null,
      title: 'Kafka consumer',
      description: null,
      taskType: 'DEEP_WORK',
      estimatedMinutes: 90,
      minimumMinutes: 20,
      scheduledStart: '2026-09-22T10:00:00Z',
      scheduledEnd: '2026-09-22T11:30:00Z',
      status: 'TODO',
      priority: 'HIGH',
      completedAt: null,
      createdAt: '2026-09-22T09:00:00Z',
      updatedAt: '2026-09-22T09:00:00Z',
    },
  ],
  activeSession: null,
  capacity: { level: 'UNKNOWN', note: 'Connect health data for capacity insights' },
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderToday() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<TodayScreen />, { wrapper });
}

describe('TodayScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    mockPush.mockClear();
  });

  it('renders momentum, tasks and capacity note', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, dashboardFixture)),
    ) as jest.Mock;

    const { findByText } = await renderToday();

    expect(await findByText('62')).toBeOnTheScreen();
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
    expect(await findByText('Not enough data yet')).toBeOnTheScreen();
  });

  it('shows an empty state when nothing is scheduled', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, { ...dashboardFixture, todayTasks: [] })),
    ) as jest.Mock;

    const { findByText } = await renderToday();

    expect(await findByText('Nothing scheduled yet')).toBeOnTheScreen();
  });

  it('shows an error with retry on failure', async () => {
    let shouldFail = true;
    globalThis.fetch = jest.fn(() => {
      if (shouldFail) {
        return Promise.resolve(jsonResponse(500, { code: 'internal' }));
      }
      return Promise.resolve(jsonResponse(200, dashboardFixture));
    }) as jest.Mock;

    const { findByText } = await renderToday();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
    shouldFail = false;
    fireEvent.press(await findByText('Try again'));
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
  });

  it('starts a session for a task', async () => {
    let activeSession: DashboardTodayDto['activeSession'] = null;
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url === 'string' && url.endsWith('/work-sessions') && init?.method === 'POST') {
        activeSession = {
          id: 'session-1',
          taskId: 'task-1',
          startedAt: '2026-09-22T10:05:00Z',
        };
        return Promise.resolve(
          jsonResponse(201, { ...activeSession, status: 'RUNNING' }),
        );
      }
      return Promise.resolve(
        jsonResponse(200, { ...dashboardFixture, activeSession }),
      );
    }) as jest.Mock;

    const { findByText } = await renderToday();

    fireEvent.press(await findByText('Start'));
    expect(await findByText('Session running')).toBeOnTheScreen();
  });

  it('opens the finish screen on Stop', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          ...dashboardFixture,
          activeSession: { id: 'session-9', taskId: null, startedAt: '2026-09-22T10:05:00Z' },
        }),
      ),
    ) as jest.Mock;

    const { findByText } = await renderToday();

    fireEvent.press(await findByText('Stop'));

    expect(mockPush).toHaveBeenCalledWith('/complete?sessionId=session-9');
  });

  it('splits scheduled tasks into now and later', async () => {
    const twoTasks: DashboardTodayDto = {
      ...dashboardFixture,
      todayTasks: [
        dashboardFixture.todayTasks[0],
        {
          ...dashboardFixture.todayTasks[0],
          id: 'task-2',
          title: 'English listening',
          scheduledStart: '2026-09-22T14:30:00Z',
          scheduledEnd: '2026-09-22T15:00:00Z',
          estimatedMinutes: 30,
        },
      ],
    };
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, twoTasks)),
    ) as jest.Mock;

    const { findByText } = await renderToday();

    expect(await findByText('Now')).toBeOnTheScreen();
    expect(await findByText('Later')).toBeOnTheScreen();
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
    expect(await findByText('English listening')).toBeOnTheScreen();
    expect(await findByText('2 tasks · 2h planned')).toBeOnTheScreen();
  });

  it('offers a first session on a fresh account', async () => {
    const firstRun: DashboardTodayDto = {
      ...dashboardFixture,
      momentum: { score: 0, weekChange: 0, streak: 0, trend7d: 0 },
      todayTasks: [],
      activeSession: null,
    };
    let activeSession: DashboardTodayDto['activeSession'] = null;
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url === 'string' && url.endsWith('/work-sessions') && init?.method === 'POST') {
        activeSession = { id: 'session-1', taskId: null, startedAt: '2026-09-22T10:05:00Z' };
        return Promise.resolve(
          jsonResponse(201, { ...activeSession, status: 'RUNNING' }),
        );
      }
      return Promise.resolve(jsonResponse(200, { ...firstRun, activeSession }));
    }) as jest.Mock;

    const { findByText } = await renderToday();

    expect(
      await findByText('Your first session will start building your personal history.'),
    ).toBeOnTheScreen();
    fireEvent.press(await findByText('Start first session'));
    expect(await findByText('Session running')).toBeOnTheScreen();
  });

  it('shows a skeleton while loading', async () => {
    globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as jest.Mock;

    const { findByTestId } = await renderToday();

    expect(await findByTestId('loading-skeleton')).toBeOnTheScreen();
  });
});
