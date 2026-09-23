import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { ProgressScreen } from './progress-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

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

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

function mockApi() {
  globalThis.fetch = jest.fn((url: string) => {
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
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ProgressScreen />, { wrapper });
}

describe('ProgressScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    mockApi();
  });

  it('renders totals, momentum, heatmap and areas', async () => {
    const { findByText } = await renderProgress();

    expect(await findByText('Your progress')).toBeOnTheScreen();
    expect(await findByText('5h')).toBeOnTheScreen();
    expect(await findByText('Spring')).toBeOnTheScreen();
    expect(await findByText('Intensity: Momentum (0–100)')).toBeOnTheScreen();
  });

  it('shows day details on tap', async () => {
    const { findByText, findByTestId } = await renderProgress();

    fireEvent.press(await findByTestId('heatmap-day-2026-09-16'));

    expect(await findByText('2026-09-16')).toBeOnTheScreen();
    expect(await findByText('Focused')).toBeOnTheScreen();
    expect(await findByText('1h 30m')).toBeOnTheScreen();
  });

  it('shows a growth state for an empty history', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/progress/history')) {
        return Promise.resolve(jsonResponse(200, { ...historyFixture, byArea: [] }));
      }
      if (typeof url === 'string' && url.includes('/progress/heatmap')) {
        return Promise.resolve(
          jsonResponse(200, {
            ...heatmapFixture,
            days: heatmapFixture.days.map((day) => ({
              ...day,
              value: 0,
              momentumScore: null,
            })),
          }),
        );
      }
      return Promise.resolve(jsonResponse(200, momentumFixture));
    }) as jest.Mock;

    const { findByText } = await renderProgress();

    expect(await findByText('Your history will grow here')).toBeOnTheScreen();
  });

  it('switches history range', async () => {
    const fetchMock = globalThis.fetch as jest.Mock;
    const { findByText } = await renderProgress();

    await findByText('Spring');
    fireEvent.press(await findByText('6M'));

    await findByText('Spring');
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
