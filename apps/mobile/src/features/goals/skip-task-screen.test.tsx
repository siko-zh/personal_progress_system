import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { SkipTaskScreen } from './skip-task-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => ({ taskId: 'task-1' }),
}));

const taskFixture = {
  id: 'task-1',
  areaId: 'area-1',
  title: 'Kafka consumer',
  status: 'TODO',
  estimatedMinutes: 90,
  skipReason: null,
};

const reasonsFixture = [
  { code: 'NO_TIME', label: 'No time' },
  { code: 'TIRED', label: 'Tired' },
];

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

function mockTaskApi(task: unknown) {
  globalThis.fetch = jest.fn((url: string) => {
    if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
    if (url.includes('/skip-reasons')) return Promise.resolve(jsonResponse(200, reasonsFixture));
    if (url.includes('/tasks/task-1')) return Promise.resolve(jsonResponse(200, task));
    return Promise.resolve(jsonResponse(404, null));
  }) as jest.Mock;
}

async function renderSkip() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<SkipTaskScreen />, { wrapper });
}

describe('SkipTaskScreen', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    mockBack.mockClear();
  });

  it('skips with a chosen reason', async () => {
    mockTaskApi(taskFixture);

    const { findByText, findByTestId } = await renderSkip();

    fireEvent.press(await findByTestId('skip-reason-NO_TIME'));
    fireEvent.press(await findByText('Confirm skip'));

    await findByText('Confirm skip');
    const patches = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/tasks/task-1') && init?.method === 'PATCH',
    );
    expect(patches.length).toBeGreaterThan(0);
    expect(JSON.parse((patches[0][1]?.body as string) ?? '{}')).toMatchObject({
      status: 'SKIPPED',
      skipReason: 'NO_TIME',
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('reopens an already skipped task', async () => {
    mockTaskApi({ ...taskFixture, status: 'SKIPPED', skipReason: 'NO_TIME' });

    const { findByText } = await renderSkip();

    expect(await findByText('Skipped today. Your previous progress is still intact. Momentum may dip slightly, but you can restore the pace tomorrow.')).toBeOnTheScreen();
    fireEvent.press(await findByText('Reopen task'));

    await findByText('Reopen task');
    const patches = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/tasks/task-1') && init?.method === 'PATCH',
    );
    expect(patches.length).toBeGreaterThan(0);
    expect(JSON.parse((patches[0][1]?.body as string) ?? '{}')).toMatchObject({ status: 'TODO' });
    expect(mockBack).toHaveBeenCalled();
  });
});
