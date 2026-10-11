import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { HabitEditScreen } from './habit-edit-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'habit-1' }),
}));

const habitFixture = {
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
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderEdit() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<HabitEditScreen />, { wrapper });
}

describe('HabitEditScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url === 'string' && url.endsWith('/habits/habit-1')) {
        return Promise.resolve(jsonResponse(200, habitFixture));
      }
      return Promise.resolve(jsonResponse(200, { ...habitFixture }));
    }) as jest.Mock;
  });

  it('saves updated targets', async () => {
    const { findByText, findByTestId } = await renderEdit();

    fireEvent.changeText(await findByTestId('habit-normal'), '90');
    fireEvent.press(await findByText('Save'));

    await findByText('Save');
    const patches = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/habits/habit-1') && init?.method === 'PATCH',
    );
    expect(patches.length).toBeGreaterThan(0);
    expect(JSON.parse((patches[0][1]?.body as string) ?? '{}')).toMatchObject({
      normalTarget: 90,
    });
  });

  it('archives the habit', async () => {
    const { findByText, findByTestId } = await renderEdit();

    expect(await findByTestId('habit-title')).toBeOnTheScreen();
    fireEvent.press(await findByText('Archive habit'));

    await findByText('Archive habit');
    const patches = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/habits/habit-1') && init?.method === 'PATCH',
    );
    expect(patches.length).toBeGreaterThan(0);
    expect(JSON.parse((patches[patches.length - 1][1]?.body as string) ?? '{}')).toMatchObject({
      active: false,
    });
  });

  it('proposes and confirms a natural-language change', async () => {
    const proposal = {
      id: 'proposal-1',
      targetEntity: 'HABIT',
      entityId: 'habit-1',
      requestedChanges: { normalTarget: 90 },
      validationResult: { valid: true, errors: [] },
      beforeSnapshot: { normalTarget: 60 },
      afterSnapshot: { normalTarget: 90 },
      status: 'PENDING',
      createdAt: '2026-09-23T00:00:00Z',
    };
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.endsWith('/habits/habit-1')) return Promise.resolve(jsonResponse(200, habitFixture));
      if (url.endsWith('/ai/change-proposals') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(200, proposal));
      }
      if (url.endsWith('/ai/change-proposals/proposal-1/confirm') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(200, { ...proposal, status: 'CONFIRMED' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByTestId } = await renderEdit();

    fireEvent.changeText(await findByTestId('habit-change-input'), 'Make it 90 minutes');
    fireEvent.press(await findByTestId('habit-change-submit'));

    expect(await findByTestId('change-diff-normalTarget')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('change-confirm'));

    await findByTestId('change-confirm');
    const confirms = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/ai/change-proposals/proposal-1/confirm') && init?.method === 'POST',
    );
    expect(confirms.length).toBeGreaterThan(0);
  });
});
