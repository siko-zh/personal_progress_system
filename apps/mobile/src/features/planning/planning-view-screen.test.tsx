import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { localDateToday } from '@/lib/date';
import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { PlanningView } from './planning-view';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

function addDays(date: string, count: number) {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + count);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

const jsonResponse = (body: unknown) => ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as Response;

async function renderPlanningView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { ...(await render(<PlanningView onStart={jest.fn()} />, { wrapper })), client };
}

describe('PlanningView calendar modes', () => {
  beforeEach(() => {
    const today = localDateToday();
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse({
      from: today,
      to: addDays(today, 6),
      timezone: 'Asia/Almaty',
      days: Array.from({ length: 7 }, (_, index) => ({
        date: addDays(today, index),
        fixedCommitments: [],
        scheduledActions: index === 0 ? [{
          id: 'task-1',
          userId: 'user-1',
          areaId: null,
          habitId: null,
          title: 'Short focus block',
          description: null,
          taskType: 'DEEP_WORK',
          estimatedMinutes: 30,
          minimumMinutes: 15,
          scheduledStart: `${today}T10:00:00`,
          scheduledEnd: `${today}T10:30:00`,
          scheduleSource: 'MANUAL',
          status: 'TODO',
          priority: 'MEDIUM',
          completedAt: null,
          createdAt: `${today}T09:00:00`,
          updatedAt: `${today}T09:00:00`,
        }] : [],
        freeWindows: [],
        availableMinutes: 0,
        overloaded: false,
      })),
      unscheduledTasks: [],
      unscheduledHabits: [],
    }))) as jest.Mock;
  });

  it('prioritizes a day axis and exposes a mobile week overview', async () => {
    const { findByTestId, getByTestId, client, unmount } = await renderPlanningView();

    expect(await findByTestId('calendar-day-axis')).toBeOnTheScreen();
    expect(await findByTestId('calendar-now-line')).toBeOnTheScreen();
    expect(await findByTestId('calendar-block-task-1')).toHaveProp('hitSlop', {
      top: 7,
      bottom: 7,
      left: 0,
      right: 0,
    });

    await act(async () => fireEvent.press(getByTestId('calendar-view-mode-week')));
    expect(await findByTestId('calendar-week-overview')).toBeOnTheScreen();

    unmount();
    client.clear();
  });

  it('opens natural-language planning as the primary Calendar action', async () => {
    const today = localDateToday();
    const { findByTestId, client, unmount } = await renderPlanningView();

    fireEvent.press(await findByTestId('plan-with-ai'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/ai-plan',
      params: { date: today, horizonDays: '1' },
    });

    unmount();
    client.clear();
  });
});
