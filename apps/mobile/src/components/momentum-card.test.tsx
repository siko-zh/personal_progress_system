import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { MomentumCard } from './momentum-card';
import { momentumBand, useMomentum } from '@/features/progress/use-momentum';
import { useAuth } from '@/store/auth';

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<MomentumCard score={62} weekChange={5} streak={3} trend7d={58.1} />, {
    wrapper,
  });
}

describe('momentumBand', () => {
  it('bands scores into low, medium and high', () => {
    expect(momentumBand(0)).toBe('low');
    expect(momentumBand(39)).toBe('low');
    expect(momentumBand(40)).toBe('medium');
    expect(momentumBand(69)).toBe('medium');
    expect(momentumBand(70)).toBe('high');
    expect(momentumBand(100)).toBe('high');
  });
});

describe('MomentumCard', () => {
  it('renders score, week change, streak and trend separately', async () => {
    const { findByText } = await renderCard();

    expect(await findByText('62')).toBeOnTheScreen();
    expect(await findByText('↑ +5 this week')).toBeOnTheScreen();
    expect(await findByText('Streak: 3 days')).toBeOnTheScreen();
    expect(await findByText('7-day average: 58')).toBeOnTheScreen();
  });

  it('renders negative change and singular day', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { findByText } = await render(
      <MomentumCard score={35} weekChange={-4} streak={1} trend7d={36.6} />,
      { wrapper },
    );

    expect(await findByText('↓ -4 this week')).toBeOnTheScreen();
    expect(await findByText('Streak: 1 day')).toBeOnTheScreen();
  });
});

describe('useMomentum', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
  });

  it('fetches momentum detail', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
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
        }),
      ),
    ) as jest.Mock;

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { findByText } = await render(<HookProbeWithText />, { wrapper });

    expect(await findByText('score:62')).toBeOnTheScreen();
  });
});

function HookProbeWithText() {
  const query = useMomentum();
  if (query.isPending) return null;
  if (query.isError) return null;
  return <Text>{`score:${query.data.score}`}</Text>;
}
