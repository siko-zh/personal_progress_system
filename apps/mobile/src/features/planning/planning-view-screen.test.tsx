import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { localDateToday } from '@/lib/date';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { isoDayOfWeek, zonedDateTimeToUtc } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { mockAiRelay } from '@/testing/ai-relay';
import { PlanningView } from './planning-view';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

async function renderPlanningView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { ...(await render(<PlanningView onStart={jest.fn()} />, { wrapper })), client };
}

describe('PlanningView calendar modes', () => {
  beforeEach(async () => {
    const today = localDateToday();
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    const data = await setupTestLocalData({
      now: zonedDateTimeToUtc(today, '09:00', 'Asia/Almaty'),
      timezone: 'Asia/Almaty',
    });
    await data.repositories.planning.createAvailabilityRule({
      dayOfWeek: isoDayOfWeek(today),
      startTime: '08:00',
      endTime: '21:00',
      kind: 'AVAILABLE',
    });
    data.useIds('task-1');
    await data.repositories.planning.createTask({
      title: 'Short focus block',
      estimatedMinutes: 30,
      minimumMinutes: 15,
      scheduledStart: zonedDateTimeToUtc(today, '10:00', 'Asia/Almaty'),
      scheduledEnd: zonedDateTimeToUtc(today, '10:30', 'Asia/Almaty'),
      scheduleSource: 'MANUAL',
    });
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

  it('hides natural-language planning when no AI relay is configured', async () => {
    const { findByTestId, queryByTestId, client, unmount } = await renderPlanningView();

    expect(await findByTestId('plan-my-day')).toBeOnTheScreen();
    expect(queryByTestId('plan-with-ai')).toBeNull();

    unmount();
    client.clear();
  });

  it('opens natural-language planning as the primary Calendar action', async () => {
    mockAiRelay(() => ({}));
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
