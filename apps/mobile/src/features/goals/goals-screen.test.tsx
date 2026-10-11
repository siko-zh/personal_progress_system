import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { GoalsScreen } from './goals-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

const goalsFixture = [
  {
    id: 'goal-1',
    userId: 'user-1',
    title: 'Java Backend',
    description: null,
    status: 'ACTIVE',
    priority: 'HIGH',
    startDate: null,
    targetDate: null,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
  },
];

const areasFixture = [
  {
    id: 'area-1',
    goalId: 'goal-1',
    title: 'Spring',
    description: null,
    weight: 1,
    status: 'ACTIVE',
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
  },
];

const tasksFixture = [
  {
    id: 'task-1',
    areaId: 'area-1',
    title: 'Kafka consumer',
    status: 'TODO',
    estimatedMinutes: 90,
    scheduledStart: '2099-10-15T13:00:00Z',
    scheduledEnd: '2099-10-15T14:30:00Z',
  },
];

const sessionsFixture = [
  {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Kafka consumer',
    habitId: null,
    habitTitle: null,
    title: null,
    goalId: 'goal-1',
    goalTitle: 'Java Backend',
    startedAt: '2026-09-20T10:00:00Z',
    endedAt: '2026-09-20T10:45:00Z',
    durationMinutes: 45,
    trackingMethod: 'TIMER',
    resultNote: 'Consumer retry policy shipped',
    status: 'COMPLETED',
    createdAt: '2026-09-20T10:00:00Z',
  },
];

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

function mockApi() {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
    if (url.includes('/areas?goalId=')) return Promise.resolve(jsonResponse(200, areasFixture));
    if (url.includes('/tasks?areaId=')) return Promise.resolve(jsonResponse(200, tasksFixture));
    if (url.includes('/habits?')) return Promise.resolve(jsonResponse(200, []));
    if (url.includes('/work-sessions')) return Promise.resolve(jsonResponse(200, sessionsFixture));
    if (url.includes('/progress/history')) {
      return Promise.resolve(
        jsonResponse(200, {
          range: 'THREE_MONTHS',
          workMinutes: 200,
          sessions: 3,
          tasksCompleted: 3,
          habitsLogged: 0,
          resultsRecorded: 0,
          byArea: [
            {
              areaId: 'area-1',
              areaTitle: 'Spring',
              goalId: 'goal-1',
              goalTitle: 'Java Backend',
              workMinutes: 200,
              sessions: 3,
              tasksCompleted: 3,
            },
          ],
          baseline: { thenAvgMinutes: 60, nowAvgMinutes: 90 },
        }),
      );
    }
    if (url.includes('/goals')) return Promise.resolve(jsonResponse(200, goalsFixture));
    if (url.includes('/tasks/task-1') && init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse(200, { ...tasksFixture[0], status: 'COMPLETED' }));
    }
    return Promise.resolve(jsonResponse(404, null));
  }) as jest.Mock;
}

async function renderGoals() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<GoalsScreen />, { wrapper });
}

describe('GoalsScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    mockApi();
  });

  it('opens the create-goal screen', async () => {
    const { findByTestId } = await renderGoals();

    fireEvent.press(await findByTestId('create-goal'));

    expect(mockPush).toHaveBeenCalledWith('/goals/new');
  });

  it('opens the skip screen from a task', async () => {
    const { findByText, findByTestId } = await renderGoals();

    fireEvent.press(await findByText('Java Backend'));
    const taskRow = await findByTestId('task-task-1');
    const skipLink = await findByTestId('skip-task-task-1');
    expect(taskRow).toHaveStyle({ minHeight: 48 });
    expect(skipLink).toHaveStyle({ minHeight: 48 });
    fireEvent.press(skipLink);

    expect(mockPush).toHaveBeenCalledWith('/goals/tasks/task-1/skip');
  });

  it('renders goals and expands hierarchy', async () => {
    const { findByText, findByTestId } = await renderGoals();

    expect(await findByText('Java Backend')).toBeOnTheScreen();
    fireEvent.press(await findByText('Java Backend'));
    expect(await findByText('Spring')).toBeOnTheScreen();
    expect(await findByTestId('task-task-1')).toBeOnTheScreen();
    expect(await findByText('Upcoming planned work')).toBeOnTheScreen();
    expect(await findByText(/Consumer retry policy shipped/)).toBeOnTheScreen();
  });

  it('shows last-3-months evidence per area', async () => {
    const { findByText, findByTestId } = await renderGoals();

    fireEvent.press(await findByText('Java Backend'));

    expect(await findByTestId('area-evidence-area-1')).toBeOnTheScreen();
    expect(await findByText('3h 20m · 3 sessions · 3 tasks')).toBeOnTheScreen();
  });

  it('toggles task completion', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    const { findByText, findByTestId } = await renderGoals();

    fireEvent.press(await findByText('Java Backend'));
    fireEvent.press(await findByTestId('task-task-1'));

    await findByTestId('task-task-1');
    const patchCalls = fetchMock.mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.includes('/tasks/task-1') && init?.method === 'PATCH',
    );
    expect(patchCalls.length).toBeGreaterThan(0);
  });

  it('shows an empty state without goals', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, []))) as jest.Mock;

    const { findByText } = await renderGoals();

    expect(await findByText('Name the direction you want to build.')).toBeOnTheScreen();
  });

  it('shows an empty state for goals without areas', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/areas?goalId=')) return Promise.resolve(jsonResponse(200, []));
      if (url.includes('/tasks?areaId=')) return Promise.resolve(jsonResponse(200, []));
      if (url.includes('/goals')) return Promise.resolve(jsonResponse(200, goalsFixture));
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByText } = await renderGoals();

    fireEvent.press(await findByText('Java Backend'));
    expect(await findByText('No areas yet')).toBeOnTheScreen();
  });

  it('shows an error with retry on failure', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(500, { code: 'internal' })),
    ) as jest.Mock;

    const { findByText } = await renderGoals();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
