import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { AnalyticsScreen } from './analytics-screen';

const weeklyFixture = {
  weekNumber: 38,
  year: 2026,
  from: '2026-09-14',
  to: '2026-09-20',
  totals: { workMinutes: 300, sessions: 5, tasksCompleted: 4, habitsLogged: 3 },
  previousTotals: { workMinutes: 200, sessions: 3, tasksCompleted: 2, habitsLogged: 1 },
  workChangePercent: 50.0,
  byArea: [],
  bestDay: { date: '2026-09-15', workMinutes: 150 },
  bestTime: { startTime: '13:00:00', endTime: '16:00:00', workMinutes: 200 },
  realResults: [],
  patterns: [],
  baseline: { periodDays: 28, activeDays: 5, avgDailyMinutes: 60, totalMinutes: 300 },
  recommendations: ['Schedule demanding work on Monday: historically your best day.'],
};

const patternsFixture = [
  {
    metric: 'work_minutes',
    condition: 'weekday_MONDAY',
    comparison: 'other_weekdays',
    observations: 12,
    periodDays: 56,
    differencePercent: 42.5,
    interpretation: 'observed association',
  },
];

const skipReasonsFixture = [{ reason: 'NO_TIME', label: 'No time', count: 3 }];

const areasFixture = [{ id: 'area-1', title: 'Spring' }];

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

function mockApi() {
  globalThis.fetch = jest.fn((url: string) => {
    if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
    if (url.includes('/analytics/weekly')) return Promise.resolve(jsonResponse(200, weeklyFixture));
    if (url.includes('/analytics/patterns')) return Promise.resolve(jsonResponse(200, patternsFixture));
    if (url.includes('/analytics/skip-reasons'))
      return Promise.resolve(jsonResponse(200, skipReasonsFixture));
    if (url.includes('/areas')) return Promise.resolve(jsonResponse(200, areasFixture));
    return Promise.resolve(jsonResponse(404, null));
  }) as jest.Mock;
}

async function renderAnalytics() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<AnalyticsScreen />, { wrapper });
}

describe('AnalyticsScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    mockApi();
  });

  it('renders weekly summary, patterns and skip reasons', async () => {
    const { findByText } = await renderAnalytics();

    expect(await findByText('Analytics')).toBeOnTheScreen();
    expect(await findByText('5h')).toBeOnTheScreen();
    expect(await findByText('Mondays')).toBeOnTheScreen();
    expect(await findByText('No time')).toBeOnTheScreen();
    expect(await findByText(/historically your best day/)).toBeOnTheScreen();
  });

  it('shows honest placeholders without data', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/analytics/weekly'))
        return Promise.resolve(
          jsonResponse(200, {
            ...weeklyFixture,
            totals: { workMinutes: 0, sessions: 0, tasksCompleted: 0, habitsLogged: 0 },
            bestDay: null,
            bestTime: null,
            recommendations: [],
          }),
        );
      if (url.includes('/areas')) return Promise.resolve(jsonResponse(200, []));
      return Promise.resolve(jsonResponse(200, []));
    }) as jest.Mock;

    const { findByText } = await renderAnalytics();

    expect(await findByText("We're still learning your patterns")).toBeOnTheScreen();
    expect(await findByText('No skips recorded')).toBeOnTheScreen();
  });

  it('shows an error with retry on failure', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(500, { code: 'internal' })),
    ) as jest.Mock;

    const { findByText } = await renderAnalytics();

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
