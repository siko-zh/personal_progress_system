import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { PlaceActionScreen } from './place-action-screen';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams = { date: '2026-09-21', time: '18:00' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

// Monday 21 September 2026, 08:00 UTC. No free time is marked at all.
const NOW = '2026-09-21T08:00:00.000Z';

async function seed(): Promise<TestLocalData> {
  const data = await setupTestLocalData({ now: NOW });
  const { planning } = data.repositories;
  data.useIds('habit-read', 'task-report', 'task-done');
  await planning.createHabit({
    title: 'Чтение книг',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 20,
    minimumTarget: 10,
    targetUnit: 'MINUTES',
  });
  await planning.createTask({ title: 'Write report', estimatedMinutes: 45 });
  await planning.createTask({ title: 'Already done', estimatedMinutes: 30 });
  await planning.updateTask('task-done', { status: 'COMPLETED' });
  return data;
}

describe('PlaceActionScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockParams = { date: '2026-09-21', time: '18:00' };
    mockBack.mockClear();
    mockReplace.mockClear();
  });

  it('puts an existing habit at the chosen time even without marked free time', async () => {
    const data = await seed();

    const { findByText, findByTestId, queryByTestId } = await renderWithClient(<PlaceActionScreen />);

    expect(await findByText('What goes at 18:00?')).toBeOnTheScreen();
    expect(await findByTestId('place-task-task-report')).toHaveTextContent(/45 min · until 18:45/);
    expect(queryByTestId('place-task-task-done')).toBeNull();
    const habit = await findByTestId('place-habit-habit-read');
    expect(habit).toHaveTextContent(/20 min · until 18:20/);

    await act(async () => fireEvent.press(habit));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listTasks()).toContainEqual(
      expect.objectContaining({
        habitId: 'habit-read',
        title: 'Чтение книг',
        scheduledStart: '2026-09-21T18:00:00.000Z',
        scheduledEnd: '2026-09-21T18:20:00.000Z',
      }),
    );
  });

  it('explains in Russian when the time is already taken and stays open', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const data = await seed();
    await data.repositories.planning.createFixedCommitment({
      title: 'Тренировка',
      date: '2026-09-21',
      startTime: '18:00',
      endTime: '19:00',
    });

    const { findByText, findByTestId } = await renderWithClient(<PlaceActionScreen />);

    expect(await findByText('Что поставить на 18:00?')).toBeOnTheScreen();
    await act(async () => fireEvent.press(await findByTestId('place-task-task-report')));

    expect(await findByTestId('place-error')).toHaveTextContent('Это время занято или пересекается с другим планом');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('offers to create a habit or task when there is nothing to place', async () => {
    await setupTestLocalData({ now: NOW });

    const { findByTestId, findByText } = await renderWithClient(<PlaceActionScreen />);

    expect(await findByTestId('place-empty')).toBeOnTheScreen();
    fireEvent.press(await findByText('New habit'));
    expect(mockReplace).toHaveBeenCalledWith('/habits/new');
  });
});
