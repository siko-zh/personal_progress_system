import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { AiHabitScreen } from './ai-habit-screen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => ({ areaId: 'area-1' }),
}));

const proposalFixture = {
  title: 'Study Spring Boot',
  measurementType: 'TIME',
  frequencyType: 'TIMES_PER_WEEK',
  frequencyValue: 3,
  normalTarget: 60,
  minimumTarget: 20,
  targetUnit: 'MINUTES',
  areaId: 'area-1',
  areaTitle: 'Spring',
  suggestedAreaTitle: null,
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
  return render(<AiHabitScreen />, { wrapper });
}

describe('AiHabitScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    mockBack.mockClear();
  });

  it('proposes a plan and creates the habit only after confirmation', async () => {
    const data = await setupTestLocalData();
    data.useIds('goal-1', 'area-1');
    await data.repositories.planning.createGoal({ title: 'Java Backend' });
    await data.repositories.planning.createArea({ goalId: 'goal-1', title: 'Spring' });
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.endsWith('/ai/habit-proposals') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(200, proposalFixture));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByText, findByTestId } = await renderAi();

    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Spring Boot by the hour');
    fireEvent.press(await findByTestId('ai-habit-submit'));

    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await data.repositories.planning.listHabits()).toEqual([]);
    fireEvent.press(await findByTestId('proposal-create'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({
        title: 'Study Spring Boot',
        areaId: 'area-1',
        normalTarget: 60,
        minimumTarget: 20,
      }),
    ]);
  });

  it('shows an honest message on unparseable input', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(422, { code: 'invalid_proposal' })),
    ) as jest.Mock;

    const { findByText, findByTestId } = await renderAi();

    fireEvent.changeText(await findByTestId('ai-habit-input'), '???');
    fireEvent.press(await findByTestId('ai-habit-submit'));

    expect(await findByText('Could not understand that yet — try shorter, concrete wording.')).toBeOnTheScreen();
  });

  it('edits the proposal in the manual form', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url !== 'string') return Promise.resolve(jsonResponse(404, null));
      if (url.endsWith('/ai/habit-proposals')) {
        return Promise.resolve(jsonResponse(200, proposalFixture));
      }
      return Promise.resolve(jsonResponse(404, null));
    }) as jest.Mock;

    const { findByTestId } = await renderAi();

    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Spring Boot by the hour');
    fireEvent.press(await findByTestId('ai-habit-submit'));
    fireEvent.press(await findByTestId('proposal-edit'));

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('/habits/new?'),
    );
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('title=Study'));
  });
});
