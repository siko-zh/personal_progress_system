import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { ReactNode } from 'react';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { localDateToday } from '@/lib/date';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { isoDayOfWeek, zonedDateTimeToUtc } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { themeForScheme } from '@/theme';
import { trackColors } from '@/theme/track-color';
import { CalendarScrollContext } from './calendar-scroll';
import { PlanningView } from './planning-view';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

async function renderPlanningView(reveal = jest.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <CalendarScrollContext.Provider value={{ reveal }}>{children}</CalendarScrollContext.Provider>
    </QueryClientProvider>
  );
  return { ...(await render(<PlanningView />, { wrapper })), client };
}

/** Drags a block by `translationY` after the long press lifted it. */
function drag(taskId: string, translationY: number) {
  fireGestureHandler(getByGestureTestId(`calendar-drag-${taskId}`), [
    { state: State.BEGAN, translationY: 0 },
    { state: State.ACTIVE, translationY: 0 },
    { state: State.ACTIVE, translationY },
    { state: State.END, translationY },
  ]);
}

describe('PlanningView calendar modes', () => {
  let data: TestLocalData;

  beforeEach(async () => {
    const today = localDateToday();
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    data = await setupTestLocalData({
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
    // Free time starts at 08:00, so the axis opens at 07:00, below its top edge:
    // the first label is not cut in half.
    expect(await findByTestId('calendar-hour-7')).toHaveStyle({ top: 14 });
    expect(await findByTestId('calendar-now-line')).toBeOnTheScreen();
    expect(await findByTestId('calendar-block-task-1')).toBeOnTheScreen();
    // A short block keeps a taller touch area.
    expect(getByGestureTestId('calendar-tap-task-1').config.hitSlop).toEqual({ top: 7, bottom: 7 });

    await act(async () => fireEvent.press(getByTestId('calendar-view-mode-week')));
    expect(await findByTestId('calendar-week-overview')).toBeOnTheScreen();

    unmount();
    client.clear();
  });

  it('offers to put something at the quarter hour of a tap on the day axis', async () => {
    const today = localDateToday();
    const { findByTestId, findByText, client, unmount } = await renderPlanningView();

    expect(await findByText('Tap an empty spot to put a habit or task there.')).toBeOnTheScreen();
    const layer = await findByTestId('calendar-place-layer');
    // The axis opens at 07:00: 14 px inset, 72 px per hour → 18:07 is 14 + 11h7m.
    await act(async () =>
      fireEvent.press(layer, { nativeEvent: { locationY: 14 + (11 + 7 / 60) * 72 } }),
    );
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/planner/place', params: { date: today, time: '18:00' } });

    // On web the press is a DOM click with offsetY instead of locationY.
    await act(async () =>
      fireEvent.press(layer, { nativeEvent: { locationY: undefined, offsetY: 14 + (12 + 31 / 60) * 72, detail: 1 } }),
    );
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/planner/place', params: { date: today, time: '19:30' } });

    unmount();
    client.clear();
  });

  it('opens a block with a tap and moves it with a long-press drag', async () => {
    const today = localDateToday();
    const { findByTestId, client, unmount } = await renderPlanningView();
    await findByTestId('calendar-block-task-1');

    await act(async () =>
      fireGestureHandler(getByGestureTestId('calendar-tap-task-1'), [
        { state: State.BEGAN },
        { state: State.ACTIVE },
        { state: State.END },
      ]),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/planner/schedule',
      params: { taskId: 'task-1', date: today },
    });

    // 10:00–10:30 dragged down 2 h 17 min snaps to 12:15–12:45.
    await act(async () => drag('task-1', (2 + 17 / 60) * 72));

    await waitFor(async () =>
      expect(await data.repositories.planning.getTask('task-1')).toMatchObject({
        scheduledStart: zonedDateTimeToUtc(today, '12:15', 'Asia/Almaty'),
        scheduledEnd: zonedDateTimeToUtc(today, '12:45', 'Asia/Almaty'),
      }),
    );

    unmount();
    client.clear();
  });

  it('keeps a block where it was when it is dropped on busy time', async () => {
    const today = localDateToday();
    await data.repositories.planning.createFixedCommitment({
      title: 'Lecture',
      date: today,
      startTime: '12:00',
      endTime: '13:00',
    });
    const { findByTestId, client, unmount } = await renderPlanningView();
    await findByTestId('calendar-block-task-1');

    await act(async () => drag('task-1', 2.25 * 72));

    expect(await findByTestId('calendar-move-error')).toHaveTextContent('This time overlaps busy time or another plan');
    expect(await data.repositories.planning.getTask('task-1')).toMatchObject({
      scheduledStart: zonedDateTimeToUtc(today, '10:00', 'Asia/Almaty'),
    });

    unmount();
    client.clear();
  });

  it('brings the current time into view once when today opens', async () => {
    const reveal = jest.fn();
    const { findByTestId, client, unmount } = await renderPlanningView(reveal);
    const now = await findByTestId('calendar-now-line');

    await act(async () => fireEvent(now, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 18 } } }));
    await act(async () => fireEvent(now, 'layout', { nativeEvent: { layout: { x: 0, y: 1, width: 300, height: 18 } } }));
    expect(reveal).toHaveBeenCalledTimes(1);

    unmount();
    client.clear();
  });

  it('shows a track block as a fill with its edge and readable text, and tags unscheduled work of a track', async () => {
    const planning = data.repositories.planning;
    data.useIds('goal-1', 'habit-1', 'task-2');
    await planning.createGoal({ title: 'Diploma', color: 'violet' });
    await planning.updateTask('task-1', { goalId: 'goal-1' });
    await planning.createHabit({ title: 'Write', goalId: 'goal-1', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 30, targetUnit: 'MINUTES' });
    await planning.createTask({ title: 'Outline', goalId: 'goal-1' });
    const { findByTestId, getAllByText, getByText, client, unmount } = await renderPlanningView();

    const block = await findByTestId('calendar-block-task-1');
    const style = StyleSheet.flatten(block.props.style);
    expect(style.borderLeftWidth).toBeUndefined();
    const violet = trackColors(themeForScheme('light').colors, 'violet');
    expect(style.backgroundColor).toBe(violet.fill);
    expect(style.borderBottomColor).toBe(violet.edge);
    expect(within(block).getByText('Short focus block')).toHaveStyle({ color: violet.on });
    expect(block).toHaveProp('accessibilityLabel', expect.stringContaining('Short focus block, Diploma, '));
    expect(within(block).getByText('Diploma')).toBeOnTheScreen();
    expect(within(block).getByText('Short focus block')).toBeOnTheScreen();
    // The same track colors the timeline block and tags the habit and task that need a time.
    expect(getAllByText('Diploma')).toHaveLength(3);
    expect(getByText('Outline')).toBeOnTheScreen();

    unmount();
    client.clear();
  });

  it('shows the day and week Free / Busy / Planned summary and switches days via the strip', async () => {
    const today = localDateToday();
    await data.repositories.planning.createFixedCommitment({
      title: 'Lecture',
      date: today,
      startTime: '12:00',
      endTime: '14:00',
    });
    const { findByTestId, getByTestId, client, unmount } = await renderPlanningView();

    expect(await findByTestId('calendar-summary-busy')).toHaveTextContent(/Busy.*2h/);
    expect(getByTestId('calendar-summary-planned')).toHaveTextContent(/Planned.*30m/);
    // 08:00–21:00 = 13h minus 2h busy minus 30m planned = 10h 30m free.
    expect(getByTestId('calendar-summary-free')).toHaveTextContent(/Free.*10h 30m/);

    const tomorrow = new Date(`${today}T12:00:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    await act(async () => fireEvent.press(getByTestId(`calendar-day-${tomorrowIso}`)));
    expect(getByTestId(`calendar-day-${tomorrowIso}`)).toHaveProp('accessibilityState', { selected: true });

    await act(async () => fireEvent.press(getByTestId('calendar-view-mode-week')));
    expect(await findByTestId('calendar-week-overview')).toBeOnTheScreen();
    expect(getByTestId('calendar-summary-busy')).toHaveTextContent(/Busy.*2h/);

    unmount();
    client.clear();
  });

  it('highlights the currently running block in the hero blue with a "now" label', async () => {
    const today = localDateToday();
    data.setNow(zonedDateTimeToUtc(today, '10:15', 'Asia/Almaty'));
    const { findByTestId, client, unmount } = await renderPlanningView();

    const block = await findByTestId('calendar-block-task-1');
    const style = StyleSheet.flatten(block.props.style);
    expect(style.backgroundColor).toBe(themeForScheme('light').colors.accentHeroSurface);
    expect(within(block).getByText('now')).toBeOnTheScreen();

    unmount();
    client.clear();
  });

  it('opens busy time for a change with a tap', async () => {
    data.useIds('busy-1');
    await data.repositories.planning.createFixedCommitment({
      title: 'Lecture',
      dayOfWeek: isoDayOfWeek(localDateToday()),
      startTime: '12:00',
      endTime: '13:00',
    });
    const { findByTestId, client, unmount } = await renderPlanningView();

    await act(async () => fireEvent.press(await findByTestId('calendar-busy-busy-1')));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/planner/commitment', params: { id: 'busy-1' } });

    unmount();
    client.clear();
  });

  it('keeps blocks ending at midnight (23:00–24:00) visible on the day axis (FIX002)', async () => {
    const today = localDateToday();
    const start = zonedDateTimeToUtc(today, '23:00', 'Asia/Almaty');
    data.useIds('late-task');
    await data.repositories.planning.createTask({
      title: 'Late review',
      scheduledStart: start,
      scheduledEnd: new Date(Date.parse(start) + 60 * 60_000).toISOString(),
      estimatedMinutes: 60,
    });
    const { findByTestId, client, unmount } = await renderPlanningView();

    const block = await findByTestId('calendar-block-late-task');
    expect(block).toBeOnTheScreen();
    expect(block.props.accessibilityLabel).toContain('23:00–24:00');

    unmount();
    client.clear();
  });

});

describe('PlanningView without free time', () => {
  it('asks for free time first instead of proposing "0 of 0"', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    mockPush.mockClear();
    const data = await setupTestLocalData({ timezone: 'Asia/Almaty' });
    await data.repositories.planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      targetUnit: 'MINUTES',
    });
    const { findByTestId, getByText, queryByTestId, client, unmount } = await renderPlanningView();

    expect(await findByTestId('planning-needs-availability')).toBeOnTheScreen();
    expect(getByText('Сначала укажите свободное время')).toBeOnTheScreen();
    expect(queryByTestId('plan-my-day')).toBeNull();
    expect(queryByTestId('build-my-week')).toBeNull();
    const setAvailability = await findByTestId('planning-set-availability');
    await act(async () => fireEvent.press(setAvailability));
    expect(mockPush).toHaveBeenCalledWith('/schedule');

    unmount();
    client.clear();
  });
});
