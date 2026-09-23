import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { RecoveryCard } from './recovery-card';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<RecoveryCard />, { wrapper });
}

describe('RecoveryCard', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
  });

  it('renders steps with habit-linked starts when active', async () => {
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/recovery/status')) {
        return Promise.resolve(jsonResponse(200, { active: true, reasons: ['LOW_MOMENTUM'] }));
      }
      if (url.includes('/recovery/plan')) {
        return Promise.resolve(
          jsonResponse(200, {
            totalMinutes: 45,
            items: [{ habitId: 'habit-1', title: 'Study Java', minutes: 20 }],
          }),
        );
      }
      if (url.endsWith('/work-sessions') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(201, { id: 'session-1', status: 'RUNNING' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByText, findByTestId } = await renderCard();

    expect(await findByText('Recovery mode')).toBeOnTheScreen();
    expect(await findByText('Study Java')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('start-recovery-habit-1'));

    await findByTestId('start-recovery-habit-1');
    const posts = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions') && init?.method === 'POST',
    );
    expect(posts.length).toBeGreaterThan(0);
    expect(JSON.parse((posts[0][1]?.body as string) ?? '{}')).toMatchObject({
      habitId: 'habit-1',
    });
  });

  it('renders nothing when inactive', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/recovery/status')) {
        return Promise.resolve(jsonResponse(200, { active: false, reasons: [] }));
      }
      if (url.includes('/recovery/plan')) {
        return Promise.resolve(jsonResponse(200, { totalMinutes: 0, items: [] }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { queryByText } = await renderCard();

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(queryByText('Recovery mode')).toBeNull();
  });
});
