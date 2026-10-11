import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { HabitCreateScreen } from './habit-create-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ areaId: 'area-1' }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderCreate() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<HabitCreateScreen />, { wrapper });
}

describe('HabitCreateScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
  });

  it('creates a TIME habit with targets', async () => {
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url === 'string' && url.endsWith('/habits') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(201, { id: 'habit-1', title: 'Study Java' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByText, findByTestId } = await renderCreate();

    fireEvent.changeText(await findByTestId('habit-title'), 'Study Java');
    fireEvent.press(await findByText('Create habit'));

    await findByText('Create habit');
    const posts = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/habits') && init?.method === 'POST',
    );
    expect(posts.length).toBeGreaterThan(0);
    expect(JSON.parse((posts[0][1]?.body as string) ?? '{}')).toMatchObject({
      title: 'Study Java',
      areaId: 'area-1',
      measurementType: 'TIME',
      normalTarget: 60,
      minimumTarget: 20,
    });
  });

  it('rejects minimum above normal', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(201, {}))) as jest.Mock;

    const { findByText, findByTestId } = await renderCreate();

    fireEvent.changeText(await findByTestId('habit-title'), 'Study Java');
    fireEvent.changeText(await findByTestId('habit-normal'), '20');
    fireEvent.changeText(await findByTestId('habit-minimum'), '60');
    fireEvent.press(await findByText('Create habit'));

    expect(await findByText('Minimum must not exceed normal')).toBeOnTheScreen();
  });
});
