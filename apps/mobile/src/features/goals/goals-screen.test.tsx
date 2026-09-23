import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { GoalsScreen } from './goals-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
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
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<GoalsScreen />, { wrapper });
}

describe('GoalsScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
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
    fireEvent.press(await findByTestId('skip-task-task-1'));

    expect(mockPush).toHaveBeenCalledWith('/goals/tasks/task-1/skip');
  });

  it('renders goals and expands hierarchy', async () => {
    const { findByText } = await renderGoals();

    expect(await findByText('Java Backend')).toBeOnTheScreen();
    fireEvent.press(await findByText('Java Backend'));
    expect(await findByText('Spring')).toBeOnTheScreen();
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
  });

  it('shows last-3-months evidence per area', async () => {
    const { findByText, findByTestId } = await renderGoals();

    fireEvent.press(await findByText('Java Backend'));

    expect(await findByTestId('area-evidence-area-1')).toBeOnTheScreen();
    expect(await findByText('3h 20m · 3 sessions · 3 tasks')).toBeOnTheScreen();
  });

  it('toggles task completion', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    const { findByText } = await renderGoals();

    fireEvent.press(await findByText('Java Backend'));
    fireEvent.press(await findByText('Kafka consumer'));

    await findByText('Kafka consumer');
    const patchCalls = fetchMock.mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.includes('/tasks/task-1') && init?.method === 'PATCH',
    );
    expect(patchCalls.length).toBeGreaterThan(0);
  });

  it('shows an empty state without goals', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, []))) as jest.Mock;

    const { findByText } = await renderGoals();

    expect(await findByText('No goals yet')).toBeOnTheScreen();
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
