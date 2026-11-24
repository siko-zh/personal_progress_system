import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { formatTimeInput } from '@/components/ui/time-field';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { zonedDateTimeToUtc } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { ScheduleActionScreen } from './schedule-action-screen';
import { fittingStarts } from './time';

const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

const TZ = 'Asia/Almaty';
// Thursday 15 October 2026, 18:10 in Almaty.
const NOW = zonedDateTimeToUtc('2026-10-15', '18:10', TZ);

async function press(screen: Awaited<ReturnType<typeof renderWithClient>>, testID: string) {
  const target = await screen.findByTestId(testID);
  await act(async () => fireEvent.press(target));
}

describe('ScheduleActionScreen', () => {
  let data: TestLocalData;

  beforeEach(async () => {
    useLocaleStore.setState({ locale: 'ru' });
    mockBack.mockClear();
    data = await setupTestLocalData({ now: NOW, timezone: TZ });
    const { planning } = data.repositories;
    for (const dayOfWeek of [4, 5]) {
      await planning.createAvailabilityRule({ dayOfWeek, startTime: '18:00', endTime: '22:30', kind: 'AVAILABLE' });
    }
    await planning.createFixedCommitment({ title: 'Курсы', date: '2026-10-15', startTime: '19:00', endTime: '20:00' });
  });

  it('names the habit and starts at the first free time that fits its length', async () => {
    data.useIds('habit-1');
    await data.repositories.planning.createHabit({
      title: 'Английский', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 20, minimumTarget: 10, targetUnit: 'MINUTES',
    });
    mockParams = { habitId: 'habit-1' };
    const screen = await renderWithClient(<ScheduleActionScreen />);

    expect(await screen.findByText('Английский')).toBeOnTheScreen();
    // 18:10 is already past the start of free time; the courses take 19:00–20:00.
    expect(screen.getByTestId('schedule-start')).toHaveDisplayValue('18:10');
    expect(screen.getByText('20 мин · до 18:30')).toBeOnTheScreen();
    expect(screen.getByTestId('schedule-start-20:00')).toBeOnTheScreen();
    await press(screen, 'schedule-start-20:00');
    await press(screen, 'schedule-confirm');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listTasks()).toEqual([
      expect.objectContaining({
        habitId: 'habit-1',
        scheduledStart: zonedDateTimeToUtc('2026-10-15', '20:00', TZ),
        scheduledEnd: zonedDateTimeToUtc('2026-10-15', '20:20', TZ),
      }),
    ]);
  });

  it('plans the minimum on another day', async () => {
    data.useIds('habit-1');
    await data.repositories.planning.createHabit({
      title: 'Spring', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 60, minimumTarget: 20, targetUnit: 'MINUTES',
    });
    mockParams = { habitId: 'habit-1' };
    const screen = await renderWithClient(<ScheduleActionScreen />);

    await press(screen, 'schedule-date-2026-10-16');
    await press(screen, 'schedule-minimum');
    expect(await screen.findByText('20 мин · до 18:20')).toBeOnTheScreen();
    await press(screen, 'schedule-confirm');

    await waitFor(async () =>
      expect(await data.repositories.planning.listTasks()).toEqual([
        expect.objectContaining({
          estimatedMinutes: 20,
          scheduledStart: zonedDateTimeToUtc('2026-10-16', '18:00', TZ),
          scheduledEnd: zonedDateTimeToUtc('2026-10-16', '18:20', TZ),
        }),
      ]),
    );
  });

  it('moves a planned task, keeps its length and says when it is now', async () => {
    data.useIds('task-1');
    await data.repositories.planning.createTask({
      title: 'Разобрать JWT',
      scheduledStart: zonedDateTimeToUtc('2026-10-15', '20:00', TZ),
      scheduledEnd: zonedDateTimeToUtc('2026-10-15', '21:30', TZ),
      scheduleSource: 'MANUAL',
    });
    mockParams = { taskId: 'task-1' };
    const screen = await renderWithClient(<ScheduleActionScreen />);

    expect(await screen.findByText(/Сейчас стоит: Чт, 15 окт\., 20:00/)).toBeOnTheScreen();
    // A typed start gets its colon: "2100" → "21:00".
    await act(async () => fireEvent.changeText(screen.getByTestId('schedule-start'), '2100'));
    expect(screen.getByTestId('schedule-start')).toHaveDisplayValue('21:00');
    expect(screen.getByText('90 мин · до 22:30')).toBeOnTheScreen();
    await press(screen, 'schedule-confirm');

    await waitFor(async () =>
      expect(await data.repositories.planning.getTask('task-1')).toMatchObject({
        scheduledStart: zonedDateTimeToUtc('2026-10-15', '21:00', TZ),
        scheduledEnd: zonedDateTimeToUtc('2026-10-15', '22:30', TZ),
      }),
    );
  });

  it('lets the user remove an already planned task from the schedule', async () => {
    data.useIds('task-1');
    await data.repositories.planning.createTask({
      title: 'Разобрать JWT',
      scheduledStart: zonedDateTimeToUtc('2026-10-15', '20:00', TZ),
      scheduledEnd: zonedDateTimeToUtc('2026-10-15', '21:30', TZ),
      scheduleSource: 'MANUAL',
    });
    mockParams = { taskId: 'task-1' };
    const screen = await renderWithClient(<ScheduleActionScreen />);

    await press(screen, 'schedule-unschedule');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.getTask('task-1')).toMatchObject({
      scheduledStart: null,
      scheduledEnd: null,
    });
  });

  it('says when no free window fits and still lets a time be typed', async () => {
    data.useIds('task-1');
    await data.repositories.planning.createTask({ title: 'Большая задача', estimatedMinutes: 300 });
    mockParams = { taskId: 'task-1' };
    const screen = await renderWithClient(<ScheduleActionScreen />);

    expect(await screen.findByTestId('schedule-no-window')).toHaveTextContent(/нет свободного окна на 300 мин/);
    expect(screen.getByTestId('schedule-confirm')).toBeDisabled();
    await act(async () => fireEvent.changeText(screen.getByTestId('schedule-start'), '23:00'));
    expect(await screen.findByText('Должно закончиться до полуночи')).toBeOnTheScreen();
  });
});

describe('time helpers', () => {
  it('adds the colon while a time is typed', () => {
    expect(formatTimeInput('1')).toBe('1');
    expect(formatTimeInput('183')).toBe('18:3');
    expect(formatTimeInput('18305')).toBe('18:30');
    expect(formatTimeInput('18:3')).toBe('18:3');
  });

  it('finds the earliest fitting start of each free window', () => {
    const windows = [{ startTime: '18:00', endTime: '19:00' }, { startTime: '20:00', endTime: '20:15' }];
    expect(fittingStarts(windows, 30)).toEqual(['18:00']);
    expect(fittingStarts(windows, 15, 18 * 60 + 12)).toEqual(['18:15', '20:00']);
    expect(fittingStarts(windows, 50, 18 * 60 + 12)).toEqual([]);
  });
});
