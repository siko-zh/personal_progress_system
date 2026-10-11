import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { AiAvailabilityScreen } from './ai-availability-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

const parseFixture = {
  available: [{ dayOfWeek: 1, startTime: '13:00:00', endTime: '16:00:00', title: null }],
  preferred: [],
  avoid: [{ dayOfWeek: 5, startTime: '19:00:00', endTime: '21:00:00', title: null }],
  fixed: [{ dayOfWeek: 2, startTime: '18:00:00', endTime: '19:30:00', title: 'Workout' }],
  constraints: ['Tuesday evening workout'],
  warnings: [],
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderAi() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<AiAvailabilityScreen />, { wrapper });
}

describe('AiAvailabilityScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it('parses free time and saves rules with source', async () => {
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.endsWith('/ai/availability-parse') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(200, parseFixture));
      }
      if (url.includes('/availability/') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(201, { id: 'rule-1' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByText, findByTestId } = await renderAi();

    fireEvent.changeText(await findByTestId('ai-availability-input'), 'Monday after 13:00');
    fireEvent.press(await findByTestId('ai-availability-submit'));

    expect(await findByText('Monday · 13:00–16:00')).toBeOnTheScreen();
    expect(await findByText('Tuesday · 18:00–19:30 · Workout')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('availability-save'));

    await findByTestId('availability-save');
    const posts = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.includes('/availability/') && init?.method === 'POST',
    );
    expect(posts.length).toBe(3);
    expect(JSON.parse((posts[0][1]?.body as string) ?? '{}')).toMatchObject({
      kind: 'AVAILABLE',
      source: 'NATURAL_LANGUAGE',
    });
    expect(JSON.parse((posts[2][1]?.body as string) ?? '{}')).toMatchObject({
      title: 'Workout',
      source: 'NATURAL_LANGUAGE',
    });
    expect(mockBack).toHaveBeenCalled();
  });
});
