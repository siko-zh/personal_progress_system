import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { CommitmentScreen } from './commitment-screen';
import { FreeTimeScreen } from './free-time-screen';
import { WeekScheduleScreen } from './week-schedule-screen';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

async function press(screen: Awaited<ReturnType<typeof renderWithClient>>, testID: string) {
  const target = await screen.findByTestId(testID);
  await act(async () => fireEvent.press(target));
}

async function type(screen: Awaited<ReturnType<typeof renderWithClient>>, testID: string, text: string) {
  const target = await screen.findByTestId(testID);
  await act(async () => fireEvent.changeText(target, text));
}

describe('Week schedule', () => {
  let data: TestLocalData;

  beforeEach(async () => {
    useLocaleStore.setState({ locale: 'ru' });
    mockPush.mockClear();
    mockBack.mockClear();
    mockParams = {};
    // Thursday 15 October 2026. The screen reads the wall clock, so fake only Date to match.
    jest.useFakeTimers({ now: new Date('2026-10-15T06:00:00.000Z'), doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'queueMicrotask', 'performance', 'hrtime', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback'] });
    data = await setupTestLocalData({ now: '2026-10-15T06:00:00.000Z' });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('lists free and busy time by weekday and opens a line for a change', async () => {
    const { planning } = data.repositories;
    data.useIds('free-1');
    await planning.createAvailabilityRule({ dayOfWeek: 1, startTime: '18:30', endTime: '22:30', kind: 'AVAILABLE' });
    data.useIds('work-1');
    await planning.createFixedCommitment({ title: 'Работа', dayOfWeek: 1, startTime: '09:00', endTime: '18:00' });
    await planning.createFixedCommitment({ title: 'Врач', date: '2026-10-20', startTime: '15:00', endTime: '16:00' });
    await planning.createFixedCommitment({ title: 'Прошло', date: '2026-10-01', startTime: '15:00', endTime: '16:00' });
    const screen = await renderWithClient(<WeekScheduleScreen />);

    expect(await screen.findByText('Понедельник')).toBeOnTheScreen();
    expect(screen.getByTestId('schedule-busy-work-1')).toHaveTextContent(/09:00–18:00.*Работа · занято/);
    expect(screen.getByTestId('schedule-free-free-1')).toHaveTextContent(/18:30–22:30.*Свободно/);
    expect(screen.getByText('Разовая занятость')).toBeOnTheScreen();
    expect(screen.getByText('Врач')).toBeOnTheScreen();
    expect(screen.queryByText('Прошло')).toBeNull();

    await press(screen, 'schedule-free-free-1');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/planner/free-time', params: { id: 'free-1' } });
  });

  it('says what to do when the week is empty', async () => {
    const screen = await renderWithClient(<WeekScheduleScreen />);
    expect(await screen.findByTestId('schedule-empty')).toHaveTextContent(/Добавьте свободное время/);
  });

  it('adds free time for all weekdays at once', async () => {
    const screen = await renderWithClient(<FreeTimeScreen />);
    await type(screen, 'free-time-start', '18:30');
    await type(screen, 'free-time-end', '22:30');
    await press(screen, 'free-time-save');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const rules = await data.repositories.planning.listAvailabilityRules(true);
    expect(rules.map((rule) => [rule.dayOfWeek, rule.startTime, rule.endTime, rule.source])).toEqual(
      [1, 2, 3, 4, 5].map((day) => [day, '18:30', '22:30', 'MANUAL']),
    );
  });

  it('moves one free-time window to another day', async () => {
    data.useIds('free-1');
    await data.repositories.planning.createAvailabilityRule({ dayOfWeek: 1, startTime: '18:30', endTime: '22:30', kind: 'AVAILABLE' });
    mockParams = { id: 'free-1' };
    const screen = await renderWithClient(<FreeTimeScreen />);

    expect(await screen.findByTestId('free-time-start')).toHaveDisplayValue('18:30');
    expect(screen.queryByTestId('free-time-day-weekdays')).toBeNull();
    await press(screen, 'free-time-day-6');
    await type(screen, 'free-time-start', '10:00');
    await type(screen, 'free-time-end', '14:00');
    await press(screen, 'free-time-save');

    await waitFor(async () =>
      expect(await data.repositories.planning.listAvailabilityRules(true)).toEqual([
        expect.objectContaining({ id: 'free-1', dayOfWeek: 6, startTime: '10:00', endTime: '14:00' }),
      ]),
    );
  });

  it('removes a free-time window', async () => {
    data.useIds('free-1');
    await data.repositories.planning.createAvailabilityRule({ dayOfWeek: 1, startTime: '18:30', endTime: '22:30', kind: 'AVAILABLE' });
    mockParams = { id: 'free-1' };
    const screen = await renderWithClient(<FreeTimeScreen />);

    await press(screen, 'free-time-remove');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listAvailabilityRules(true)).toEqual([]);
  });

  it('asks for a day before saving free time', async () => {
    const screen = await renderWithClient(<FreeTimeScreen />);
    for (const day of [1, 2, 3, 4, 5]) await press(screen, `free-time-day-${day}`);
    await press(screen, 'free-time-save');

    expect(await screen.findByText('Выберите хотя бы один день')).toBeOnTheScreen();
    expect(await data.repositories.planning.listAvailabilityRules()).toEqual([]);
  });

  it('adds weekly busy time on the chosen days', async () => {
    mockParams = { date: '2026-10-15' };
    const screen = await renderWithClient(<CommitmentScreen />);
    await type(screen, 'commitment-title', 'Работа');
    await act(async () => fireEvent.press(screen.getByText('Каждую неделю')));
    await press(screen, 'commitment-day-weekdays');
    await type(screen, 'commitment-start', '09:00');
    await type(screen, 'commitment-end', '18:00');
    await press(screen, 'commitment-save');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const blocks = await data.repositories.planning.listFixedCommitments();
    expect(blocks.map((block) => [block.title, block.dayOfWeek, block.date, block.recurring])).toEqual(
      [1, 2, 3, 4, 5].map((day) => ['Работа', day, null, true]),
    );
  });

  it('turns weekly busy time into a one-off date', async () => {
    data.useIds('work-1');
    await data.repositories.planning.createFixedCommitment({ title: 'Работа', dayOfWeek: 1, startTime: '09:00', endTime: '18:00' });
    mockParams = { id: 'work-1' };
    const screen = await renderWithClient(<CommitmentScreen />);

    expect(await screen.findByTestId('commitment-title')).toHaveDisplayValue('Работа');
    await act(async () => fireEvent.press(screen.getByText('Один раз')));
    await press(screen, 'commitment-date-2026-10-19');
    await press(screen, 'commitment-save');

    await waitFor(async () =>
      expect(await data.repositories.planning.listFixedCommitments()).toEqual([
        expect.objectContaining({ id: 'work-1', date: '2026-10-19', dayOfWeek: null, recurring: false }),
      ]),
    );
  });

  it('deletes busy time', async () => {
    data.useIds('work-1');
    await data.repositories.planning.createFixedCommitment({ title: 'Работа', dayOfWeek: 1, startTime: '09:00', endTime: '18:00' });
    mockParams = { id: 'work-1' };
    const screen = await renderWithClient(<CommitmentScreen />);

    await press(screen, 'commitment-remove');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listFixedCommitments()).toEqual([]);
  });
});
