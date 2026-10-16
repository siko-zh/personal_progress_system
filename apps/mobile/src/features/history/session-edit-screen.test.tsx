import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { SessionEditScreen } from './session-edit-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'session-1' }),
}));

async function press(screen: Awaited<ReturnType<typeof renderWithClient>>, testID: string) {
  const target = await screen.findByTestId(testID);
  await act(async () => fireEvent.press(target));
}

describe('SessionEditScreen', () => {
  let data: TestLocalData;

  beforeEach(async () => {
    useLocaleStore.setState({ locale: 'ru' });
    mockBack.mockClear();
    // 18:00 in Almaty on Friday 16 October 2026.
    data = await setupTestLocalData({ now: '2026-10-16T13:00:00.000Z', timezone: 'Asia/Almaty' });
    data.useIds('habit-1');
    await data.repositories.planning.createHabit({
      title: 'Spring Boot', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 60, minimumTarget: 20, targetUnit: 'MINUTES',
    });
    data.useIds('session-1');
    await data.repositories.tracking.createManualSession({ habitId: 'habit-1', startedAt: '2026-10-16T08:00:00.000Z', durationMinutes: 310 });
  });

  it('corrects the minutes, the day and the result', async () => {
    const screen = await renderWithClient(<SessionEditScreen />);

    expect(await screen.findByText('Spring Boot')).toBeOnTheScreen();
    expect(screen.getByTestId('session-edit-minutes')).toHaveDisplayValue('310');
    await act(async () => fireEvent.changeText(screen.getByTestId('session-edit-minutes'), '31'));
    await press(screen, 'session-edit-day-2026-10-15');
    await act(async () => fireEvent.changeText(screen.getByTestId('session-edit-result'), 'Фильтры'));
    await press(screen, 'session-edit-save');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.tracking.getSession('session-1')).toMatchObject({
      durationMinutes: 31,
      startedAt: '2026-10-15T08:00:00.000Z',
      resultNote: 'Фильтры',
    });
    expect(await data.repositories.tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-10-15', status: 'MINIMUM', value: 31 }),
    ]);
  });

  it('deletes the record only after a confirmation', async () => {
    const screen = await renderWithClient(<SessionEditScreen />);

    await press(screen, 'session-delete');
    expect(await screen.findByTestId('session-delete-confirmation')).toHaveTextContent(/Удалить 5 ч 10 мин работы\?/);
    expect(await data.repositories.tracking.getSession('session-1')).not.toBeNull();
    await press(screen, 'session-delete-confirm');

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.tracking.getSession('session-1')).toBeNull();
    expect(await data.repositories.tracking.listHabitEntries('habit-1')).toEqual([]);
  });

  it('does not save minutes outside 1–1440', async () => {
    const screen = await renderWithClient(<SessionEditScreen />);
    await act(async () => fireEvent.changeText(await screen.findByTestId('session-edit-minutes'), '0'));

    expect(screen.getByText('От 1 до 1440')).toBeOnTheScreen();
    expect(screen.getByTestId('session-edit-save')).toBeDisabled();
  });
});
