import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { ProgressScreen } from './progress-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

const goalsFixture = [
  {
    id: 'goal-1',
    userId: 'user-1',
    title: 'Java Backend',
    description: 'Become job-ready',
    status: 'ACTIVE',
    priority: 'HIGH',
    startDate: null,
    targetDate: null,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
  },
];

const momentumFixture = {
  date: '2026-09-22',
  score: 62,
  weekChange: 5,
  streak: 3,
  trend7d: 58.1,
  trend14d: 55.0,
  trend30d: 50.0,
  breakdown: { workScore: 25, goalScore: 12.5, consistencyScore: 14.6, recoveryScore: 10 },
  minimumDayMaintained: true,
  algorithmVersion: '1.0',
};

const historyFixture = {
  range: 'THREE_MONTHS',
  from: '2026-06-22',
  to: '2026-09-22',
  workMinutes: 300,
  sessions: 5,
  tasksCompleted: 4,
  habitsLogged: 3,
  resultsRecorded: 2,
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
};

const heatmapFixture = {
  metric: 'MOMENTUM',
  from: '2026-09-15',
  to: '2026-09-22',
  days: [
    { date: '2026-09-15', value: 0, momentumScore: null, workMinutes: 0, completedTasks: 0, completedHabits: 0, minimumDay: null },
    { date: '2026-09-16', value: 55, momentumScore: 55, workMinutes: 90, completedTasks: 1, completedHabits: 1, minimumDay: true },
    { date: '2026-09-17', value: 0, momentumScore: 0, workMinutes: 0, completedTasks: 0, completedHabits: 0, minimumDay: false },
  ],
};

const weeklyFixture = {
  weekNumber: 38,
  year: 2026,
  from: '2026-09-14',
  to: '2026-09-20',
  totals: { workMinutes: 120, sessions: 2, tasksCompleted: 1, habitsLogged: 1 },
  previousTotals: { workMinutes: 60, sessions: 1, tasksCompleted: 0, habitsLogged: 0 },
  workChangePercent: 100,
  byArea: [
    {
      areaId: 'area-1',
      areaTitle: 'Spring',
      goalId: 'goal-1',
      goalTitle: 'Java Backend',
      workMinutes: 120,
      sessions: 2,
      tasksCompleted: 1,
    },
  ],
  bestDay: null,
  bestTime: null,
  rhythm: { activeDays: 2, periodDays: 7, scheduledBlocks: 1, completedBlocks: 1, missedBlocks: 0 },
  realResults: [],
  patterns: [],
  baseline: { periodDays: 28, activeDays: 4, avgDailyMinutes: 60, totalMinutes: 300 },
  recommendations: [],
};

const sessionsFixture = [
  {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Security module',
    habitId: null,
    habitTitle: null,
    title: 'Security module',
    goalId: 'goal-1',
    goalTitle: 'Java Backend',
    startedAt: '2026-09-20T10:00:00Z',
    endedAt: '2026-09-20T10:45:00Z',
    durationMinutes: 45,
    trackingMethod: 'TIMER',
    resultNote: 'JWT flow implemented',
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
  globalThis.fetch = jest.fn((url: string) => {
    if (typeof url === 'string' && url.endsWith('/goals')) {
      return Promise.resolve(jsonResponse(200, goalsFixture));
    }
    if (typeof url === 'string' && url.includes('/analytics/weekly')) {
      return Promise.resolve(jsonResponse(200, weeklyFixture));
    }
    if (typeof url === 'string' && url.includes('/work-sessions')) {
      return Promise.resolve(jsonResponse(200, sessionsFixture));
    }
    if (typeof url === 'string' && url.includes('/progress/history')) {
      return Promise.resolve(jsonResponse(200, historyFixture));
    }
    if (typeof url === 'string' && url.includes('/progress/heatmap')) {
      return Promise.resolve(jsonResponse(200, heatmapFixture));
    }
    return Promise.resolve(jsonResponse(200, momentumFixture));
  }) as jest.Mock;
}

async function renderProgress() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ProgressScreen />, { wrapper });
}

describe('ProgressScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    mockApi();
  });

  it('renders totals, goal hierarchy, milestones and heatmap', async () => {
    const { findByText, findByTestId } = await renderProgress();

    expect(await findByText('What you have built')).toBeOnTheScreen();
    expect(await findByText('5h')).toBeOnTheScreen();
    expect(await findByTestId('progress-goal-goal-1')).toBeOnTheScreen();
    expect(await findByText('2h')).toBeOnTheScreen();
    expect(await findByText('JWT flow implemented')).toBeOnTheScreen();
    expect(await findByText('Contribution history')).toBeOnTheScreen();
  });

  it('opens a goal hierarchy and profile settings', async () => {
    const { findByTestId } = await renderProgress();

    fireEvent.press(await findByTestId('progress-goal-goal-1'));
    const settingsButton = await findByTestId('open-profile');
    expect(settingsButton).toHaveStyle({ width: 48, height: 48 });
    fireEvent.press(settingsButton);

    expect(mockPush).toHaveBeenCalledWith('/goals?goalId=goal-1');
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  it('shows day details on tap', async () => {
    const { findByText, findByTestId } = await renderProgress();

    const heatmapDay = await findByTestId('heatmap-day-2026-09-16');
    expect(heatmapDay).toHaveProp('hitSlop', 14);
    fireEvent.press(heatmapDay);

    expect(await findByText('2026-09-16')).toBeOnTheScreen();
    expect(await findByText('Focused')).toBeOnTheScreen();
    expect(await findByText('1h 30m')).toBeOnTheScreen();
  });

  it('shows a growth state for an empty history', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/progress/history')) {
        return Promise.resolve(jsonResponse(200, {
          ...historyFixture,
          workMinutes: 0,
          sessions: 0,
          tasksCompleted: 0,
          habitsLogged: 0,
          resultsRecorded: 0,
          byArea: [],
        }));
      }
      if (typeof url === 'string' && url.includes('/progress/heatmap')) {
        return Promise.resolve(
          jsonResponse(200, {
            ...heatmapFixture,
            days: heatmapFixture.days.map((day) => ({
              ...day,
              value: 0,
              momentumScore: null,
              workMinutes: 0,
              completedTasks: 0,
              completedHabits: 0,
            })),
          }),
        );
      }
      if (url.endsWith('/goals')) return Promise.resolve(jsonResponse(200, goalsFixture));
      if (url.includes('/analytics/weekly')) {
        return Promise.resolve(jsonResponse(200, { ...weeklyFixture, byArea: [] }));
      }
      if (url.includes('/work-sessions')) return Promise.resolve(jsonResponse(200, []));
      return Promise.resolve(jsonResponse(200, momentumFixture));
    }) as jest.Mock;

    const { findByText } = await renderProgress();

    expect(await findByText('Your history starts with one action.')).toBeOnTheScreen();
    expect(await findByText('Goals in progress')).toBeOnTheScreen();
  });

  it('switches history range', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    const { findByText, findByTestId } = await renderProgress();

    await findByTestId('progress-goal-goal-1');
    fireEvent.press(await findByText('6M'));

    await findByTestId('progress-goal-goal-1');
    const historyCalls = fetchMock.mock.calls.filter(([url]: [string]) =>
      url.includes('/progress/history'),
    );
    expect(historyCalls.some(([url]: [string]) => url.includes('SIX_MONTHS'))).toBe(true);
  });

  it('shows an error with retry on failure', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(500, { code: 'internal' })),
    ) as jest.Mock;

    const { findByText } = await renderProgress();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
