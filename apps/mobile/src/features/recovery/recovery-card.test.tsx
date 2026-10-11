import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { RecoveryCard } from './recovery-card';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<RecoveryCard />, { wrapper });
}

describe('RecoveryCard', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
  });

  it('renders steps with habit-linked starts when active', async () => {
    const data = await setupTestLocalData();
    data.useIds('habit-1');
    await data.repositories.planning.createHabit({
      title: 'Study Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
    });
    globalThis.fetch = jest.fn((url: string) => {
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
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByText, findByTestId } = await renderCard();

    expect(await findByText('Recovery')).toBeOnTheScreen();
    expect(await findByText('Study Java')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('start-recovery-habit-1'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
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
    expect(queryByText('Recovery')).toBeNull();
  });
});
