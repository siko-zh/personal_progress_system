import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { AiPlanScreen } from './ai-plan-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => ({ date: '2026-10-01', horizonDays: '1' }),
}));

const proposal = {
  id: 'proposal-1',
  habitId: 'habit-1',
  habitTitle: 'Study Java',
  status: 'PENDING',
  candidates: [{
    id: 'slot-1',
    date: '2026-10-01',
    startTime: '15:00:00',
    endTime: '16:00:00',
    durationMinutes: 60,
    preferenceFit: 1,
    spacingQuality: 1,
    reasons: [],
  }],
  explanation: 'A deterministic slot',
  warnings: [],
};

const jsonResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(body),
}) as Response;

async function renderScreen() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...(await render(<AiPlanScreen />, { wrapper })), client };
}

describe('AiPlanScreen', () => {
  beforeEach(() => {
    mockBack.mockClear();
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/ai/plan-proposals') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(200, {
          interpretation: 'Make time for Java today',
          proposals: [proposal],
          warnings: [],
        }));
      }
      if (url.endsWith('/planning/proposals/proposal-1/accept') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(200, { ...proposal, status: 'ACCEPTED' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;
  });

  it('lets controls handle the first tap and dismisses the keyboard on drag', async () => {
    const { getByTestId, client, unmount } = await renderScreen();
    const form = getByTestId('ai-plan-scroll');

    expect(form).toHaveProp('keyboardDismissMode', 'on-drag');
    expect(form).toHaveProp('keyboardShouldPersistTaps', 'handled');

    unmount();
    client.clear();
  });

  it('creates a natural-language proposal without applying it automatically', async () => {
    const { findByTestId, getByText, client, unmount } = await renderScreen();

    fireEvent.changeText(await findByTestId('ai-plan-input'), 'Make time for Java today');
    fireEvent.press(await findByTestId('ai-plan-submit'));

    expect(await findByTestId('ai-plan-interpretation')).toBeOnTheScreen();
    expect(getByText('Study Java')).toBeOnTheScreen();
    const proposalCall = (globalThis.fetch as jest.Mock).mock.calls.find(
      ([url]: [string]) => url.endsWith('/ai/plan-proposals'),
    );
    expect(JSON.parse(proposalCall[1].body as string)).toEqual({
      text: 'Make time for Java today',
      date: '2026-10-01',
      horizonDays: 1,
    });
    expect((globalThis.fetch as jest.Mock).mock.calls.some(
      ([url]: [string]) => url.includes('/accept'),
    )).toBe(false);

    fireEvent.press(await findByTestId('proposal-apply-selected-proposal-1'));
    await waitFor(() => expect((globalThis.fetch as jest.Mock).mock.calls.some(
      ([url]: [string]) => url.endsWith('/planning/proposals/proposal-1/accept'),
    )).toBe(true));
    const acceptCall = (globalThis.fetch as jest.Mock).mock.calls.find(
      ([url]: [string]) => url.endsWith('/planning/proposals/proposal-1/accept'),
    );
    expect(JSON.parse(acceptCall[1].body as string)).toMatchObject({ slotIds: ['slot-1'] });

    unmount();
    client.clear();
  });
});
