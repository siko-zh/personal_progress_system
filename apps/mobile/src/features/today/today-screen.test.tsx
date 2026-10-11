import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { TodayScreen } from './today-screen';
import type { DashboardTodayDto, TodayHabitDto } from './types';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const habitFixture: TodayHabitDto = {
  id: 'habit-1',
  goalId: 'goal-1',
  goalTitle: 'Junior Java Backend Developer',
  areaId: null,
  areaTitle: null,
  title: 'Study Spring Boot',
  measurementType: 'TIME',
  normalTarget: 60,
  minimumTarget: 20,
  targetUnit: 'MINUTES',
  todayValue: 0,
  entryStatus: null,
  skipReason: null,
};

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
  todayHabits: [habitFixture],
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
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<TodayScreen />, { wrapper });
}

describe('TodayScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    mockPush.mockClear();
  });

  it('renders momentum, current habit action, goal contribution and tasks', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, dashboardFixture)),
    ) as jest.Mock;

    const { findByText, findByTestId } = await renderToday();

    expect(await findByText('62')).toBeOnTheScreen();
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByTestId('current-action')).toBeOnTheScreen();
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
    expect(await findByText('Capacity · building baseline')).toBeOnTheScreen();
  });

  it('localizes actions and momentum but never user-authored titles', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, {
      ...dashboardFixture,
      todayHabits: [{ ...habitFixture, title: 'Today', goalTitle: 'Progress' }],
    }))) as jest.Mock;
    const { findByText, findByTestId } = await renderToday();
    expect(await findByText('Темп')).toBeOnTheScreen();
    expect(await findByText('Сейчас')).toBeOnTheScreen();
    expect(await findByText('Today')).toBeOnTheScreen();
    expect(await findByText('Progress')).toBeOnTheScreen();
    expect(await findByText('0 / 60 мин')).toBeOnTheScreen();
    expect(await findByTestId('open-profile')).toHaveProp('accessibilityLabel', 'Профиль');
  });

  it('shows start-your-system on a fresh account', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          ...dashboardFixture,
          todayTasks: [],
          todayHabits: [],
          activeSession: null,
        }),
      ),
    ) as jest.Mock;

    const { findByTestId, findByText } = await renderToday();

    expect(await findByTestId('empty-create-goal')).toBeOnTheScreen();
    expect(await findByTestId('empty-add-habit')).toBeOnTheScreen();
    expect(await findByText(/Build what you want to become/)).toBeOnTheScreen();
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
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
  });

  it('starts a habit session from the current action', async () => {
    let activeSession: DashboardTodayDto['activeSession'] = null;
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url === 'string' && url.endsWith('/work-sessions') && init?.method === 'POST') {
        activeSession = {
          id: 'session-2',
          taskId: null,
          taskTitle: null,
          habitId: 'habit-1',
          habitTitle: 'Study Spring Boot',
          goalId: 'goal-1',
          goalTitle: 'Junior Java Backend Developer',
          plannedMinutes: 60,
          startedAt: '2026-09-22T10:05:00Z',
        };
        return Promise.resolve(jsonResponse(201, { ...activeSession, status: 'RUNNING' }));
      }
      return Promise.resolve(
        jsonResponse(200, { ...dashboardFixture, todayTasks: [], activeSession }),
      );
    }) as jest.Mock;

    const { findByTestId, findByText } = await renderToday();

    fireEvent.press(await findByTestId('current-action'));
    expect(await findByTestId('session-goal-block')).toBeOnTheScreen();
    expect(await findByText('Finish & record result')).toBeOnTheScreen();
  });

  it('quick-starts focus for the current scheduled task', async () => {
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/work-sessions') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(201, { id: 'session-task', status: 'RUNNING' }));
      }
      return Promise.resolve(jsonResponse(200, dashboardFixture));
    }) as jest.Mock;

    const { findByTestId } = await renderToday();

    fireEvent.press(await findByTestId('current-action'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    const start = (globalThis.fetch as jest.Mock).mock.calls.find(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions') && init?.method === 'POST',
    );
    expect(JSON.parse((start?.[1]?.body as string) ?? '{}')).toMatchObject({ taskId: 'task-1' });
  });

  it('opens the finish screen with contribution context on stop', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          ...dashboardFixture,
          activeSession: {
            id: 'session-9',
            taskId: null,
            taskTitle: null,
            habitId: 'habit-1',
            habitTitle: 'Study Spring Boot',
            goalId: 'goal-1',
            goalTitle: 'Junior Java Backend Developer',
            plannedMinutes: 60,
            startedAt: '2026-09-22T10:05:00Z',
          },
        }),
      ),
    ) as jest.Mock;

    const { findByText } = await renderToday();

    fireEvent.press(await findByText('Finish & record result'));

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('/complete?sessionId=session-9'),
    );
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('habitTitle=Study+Spring+Boot'),
    );
  });

  it('marks habit done when target reached', async () => {
    const reached: DashboardTodayDto = {
      ...dashboardFixture,
      todayHabits: [{ ...habitFixture, todayValue: 62 }],
    };
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (
        typeof url === 'string' &&
        url.includes('/habits/habit-1/entries/') &&
        init?.method === 'PUT'
      ) {
        return Promise.resolve(
          jsonResponse(200, {
            id: 'entry-1',
            habitId: 'habit-1',
            localDate: '2026-09-22',
            status: 'DONE',
            value: 62,
          }),
        );
      }
      return Promise.resolve(jsonResponse(200, reached));
    }) as jest.Mock;

    const { findByTestId, findByText } = await renderToday();

    expect(await findByText('62 / 60 min')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('habit-done-habit-1'));
    expect(await findByTestId('habit-done-habit-1')).toBeOnTheScreen();
  });

  it('lists multiple habits with states and keeps anytime tasks quiet', async () => {
    const multi: DashboardTodayDto = {
      ...dashboardFixture,
      todayTasks: [
        {
          ...dashboardFixture.todayTasks[0],
          id: 'task-anytime',
          title: 'Review PR comments',
          scheduledStart: null,
          scheduledEnd: null,
        },
      ],
      todayHabits: [
        habitFixture,
        {
          ...habitFixture,
          id: 'habit-2',
          title: 'LeetCode drills',
          todayValue: 2,
          entryStatus: 'DONE',
        },
        {
          ...habitFixture,
          id: 'habit-3',
          title: 'English listening',
          entryStatus: 'SKIPPED',
          skipReason: 'TIRED',
        },
      ],
    };
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, multi)),
    ) as jest.Mock;

    const { findByText, findByTestId } = await renderToday();

    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('LeetCode drills')).toBeOnTheScreen();
    expect(await findByText('Done today')).toBeOnTheScreen();
    expect(await findByText('English listening')).toBeOnTheScreen();
    expect(await findByText(/history intact/)).toBeOnTheScreen();
    expect(await findByText('Review PR comments')).toBeOnTheScreen();
    expect(await findByText('Find time')).toBeOnTheScreen();
    expect(await findByTestId('current-action')).toBeOnTheScreen();
  });

  it('prioritizes Now, then Next, needs-time work and completed tasks', async () => {
    const hierarchy: DashboardTodayDto = {
      ...dashboardFixture,
      todayTasks: [
        dashboardFixture.todayTasks[0],
        {
          ...dashboardFixture.todayTasks[0],
          id: 'task-next',
          title: 'Review Spring Security',
          scheduledStart: '2026-09-22T12:00:00Z',
          scheduledEnd: '2026-09-22T12:45:00Z',
        },
        {
          ...dashboardFixture.todayTasks[0],
          id: 'task-unscheduled',
          title: 'Write project notes',
          scheduledStart: null,
          scheduledEnd: null,
        },
        {
          ...dashboardFixture.todayTasks[0],
          id: 'task-done',
          title: 'Set up repository',
          status: 'COMPLETED',
          completedAt: '2026-09-22T09:30:00Z',
        },
      ],
    };
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, hierarchy))) as jest.Mock;

    const { findByText, findByTestId } = await renderToday();

    expect(await findByText('Now')).toBeOnTheScreen();
    expect(await findByTestId('today-next')).toBeOnTheScreen();
    expect(await findByText('Review Spring Security')).toBeOnTheScreen();
    expect(await findByTestId('today-later')).toBeOnTheScreen();
    expect(await findByTestId('needs-time')).toBeOnTheScreen();
    expect(await findByText('Write project notes')).toBeOnTheScreen();
    expect(await findByTestId('completed-task-task-done')).toBeOnTheScreen();

    fireEvent.press(await findByTestId('find-time-task-unscheduled'));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/planner/schedule',
        params: expect.objectContaining({ taskId: 'task-unscheduled' }),
      }),
    );
  });

  it('shows a skeleton while loading', async () => {
    globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as jest.Mock;

    const { findByTestId } = await renderToday();

    expect(await findByTestId('loading-skeleton')).toBeOnTheScreen();
  });
});
