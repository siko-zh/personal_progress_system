import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { HabitSkipScreen } from './habit-skip-screen';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockHabitId = 'habit-time';
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
  useLocalSearchParams: () => ({ id: mockHabitId }),
}));

async function seedHabits() {
  const data = await setupTestLocalData({ now: '2026-09-22T09:30:00.000Z' });
  data.useIds('habit-time', 'habit-check');
  await data.repositories.planning.createHabit({
    title: 'Java',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  await data.repositories.planning.createHabit({
    title: 'Vitamins',
    measurementType: 'BOOLEAN',
    frequencyType: 'DAILY',
  });
  return data;
}

describe('HabitSkipScreen', () => {
  beforeEach(() => {
    mockHabitId = 'habit-time';
    mockBack.mockClear();
    mockReplace.mockClear();
    useLocaleStore.setState({ locale: 'ru' });
  });

  it('offers the minimum before a skip and starts it as a focus session', async () => {
    const data = await seedHabits();

    const { findByTestId, findByText } = await renderWithClient(<HabitSkipScreen />);

    expect(await findByText('Сделать минимум · 20 мин')).toBeOnTheScreen();
    const doMinimum = await findByTestId('habit-skip-do-minimum');
    await act(async () => fireEvent.press(doMinimum));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      habitId: 'habit-time',
      plannedMinutes: 20,
    });
    expect(await data.repositories.tracking.listHabitEntries('habit-time')).toEqual([]);
  });

  it('skips without a reason, which is optional', async () => {
    const data = await seedHabits();

    const { findByTestId, findByText } = await renderWithClient(<HabitSkipScreen />);

    expect(await findByText('Причина (необязательно)')).toBeOnTheScreen();
    await act(async () => fireEvent.press(await findByTestId('habit-skip-confirm')));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.tracking.listHabitEntries('habit-time')).toEqual([
      expect.objectContaining({ localDate: '2026-09-22', status: 'SKIPPED', skipReason: null }),
    ]);
  });

  it('has no minimum shortcut for a yes/no habit', async () => {
    mockHabitId = 'habit-check';
    await seedHabits();

    const { findByTestId, queryByTestId } = await renderWithClient(<HabitSkipScreen />);

    expect(await findByTestId('habit-skip-confirm')).toBeOnTheScreen();
    expect(queryByTestId('habit-skip-do-minimum')).toBeNull();
  });
});
