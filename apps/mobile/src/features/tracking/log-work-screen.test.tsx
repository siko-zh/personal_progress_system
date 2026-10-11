import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { LogWorkScreen } from './log-work-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

const habitsFixture = [
  {
    id: 'habit-1',
    userId: 'user-1',
    areaId: 'area-1',
    title: 'Study Java',
    description: null,
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    frequencyConfig: null,
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
    priority: 'MEDIUM',
    active: true,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
  },
];

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderLog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<LogWorkScreen />, { wrapper });
}

describe('LogWorkScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.includes('/habits?active=true')) return Promise.resolve(jsonResponse(200, habitsFixture));
      if (url.endsWith('/tasks')) return Promise.resolve(jsonResponse(200, []));
      if (url.endsWith('/work-sessions/manual')) {
        return Promise.resolve(jsonResponse(201, { id: 'session-9' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;
  });

  it('logs work for a habit with duration and result', async () => {
    const { findByText, findByTestId } = await renderLog();

    fireEvent.press(await findByTestId('log-habit-habit-1'));
    fireEvent.changeText(await findByTestId('log-duration'), '45');
    fireEvent.changeText(await findByTestId('log-result'), 'JWT implemented');
    fireEvent.press(await findByText('Save'));

    await findByText('Save');
    const manuals = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions/manual') && init?.method === 'POST',
    );
    expect(manuals.length).toBeGreaterThan(0);
    expect(JSON.parse((manuals[0][1]?.body as string) ?? '{}')).toMatchObject({
      habitId: 'habit-1',
      durationMinutes: 45,
      resultNote: 'JWT implemented',
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('rejects out-of-range durations', async () => {
    const { findByText, findByTestId } = await renderLog();

    fireEvent.changeText(await findByTestId('log-duration'), '2000');
    fireEvent.press(await findByText('Save'));

    expect(await findByText('Between 1 and 1440')).toBeOnTheScreen();
  });
});
