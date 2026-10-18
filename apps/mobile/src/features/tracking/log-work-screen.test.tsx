import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { LogWorkScreen } from './log-work-screen';

const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

const NOW = '2026-09-22T18:00:00.000Z';

async function seed() {
  const data = await setupTestLocalData({ now: NOW });
  const { planning } = data.repositories;
  data.useIds('goal-1', 'area-1', 'habit-1', 'task-archived');
  await planning.createGoal({ title: 'Java Backend' });
  await planning.createArea({ goalId: 'goal-1', title: 'Spring' });
  await planning.createHabit({
    title: 'Study Java',
    areaId: 'area-1',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  await planning.createTask({ title: 'Old idea' });
  await planning.updateTask('task-archived', { status: 'ARCHIVED' });
  return data;
}

describe('LogWorkScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
    mockParams = {};
  });

  it('starts with the habit it was opened from and offers no yes / no habits or finished tasks', async () => {
    const data = await seed();
    data.useIds('habit-sleep', 'task-done');
    await data.repositories.planning.createHabit({ title: 'Sleep early', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await data.repositories.planning.createTask({ title: 'Shipped' });
    await data.repositories.planning.updateTask('task-done', { status: 'COMPLETED' });
    mockParams = { habitId: 'habit-1' };

    const { findByTestId, queryByTestId } = await renderWithClient(<LogWorkScreen />);

    expect(await findByTestId('log-habit-habit-1')).toHaveProp('accessibilityState', expect.objectContaining({ selected: true }));
    expect(queryByTestId('log-habit-habit-sleep')).toBeNull();
    expect(queryByTestId('log-task-task-done')).toBeNull();
  });

  it('suggests the usual session length and localizes habit targets', async () => {
    const data = await seed();
    await data.repositories.workspace.update({ profile: { defaultSessionMinutes: 30 } });
    useLocaleStore.setState({ locale: 'ru' });

    const { findByTestId, findByText } = await renderWithClient(<LogWorkScreen />);

    expect(await findByTestId('log-duration')).toHaveProp('value', '30');
    expect(await findByText('60 мин · минимум 20 мин')).toBeOnTheScreen();
  });

  it('logs work for a habit with duration and result into the local history', async () => {
    const data = await seed();

    const { findByText, findByTestId, queryByTestId } = await renderWithClient(<LogWorkScreen />);

    expect(await findByText('No tasks')).toBeOnTheScreen();
    expect(queryByTestId('log-task-task-archived')).toBeNull();
    fireEvent.press(await findByTestId('log-habit-habit-1'));
    fireEvent.changeText(await findByTestId('log-duration'), '45');
    fireEvent.changeText(await findByTestId('log-result'), 'JWT implemented');
    fireEvent.press(await findByText('Save'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const [session] = await data.repositories.tracking.listSessions();
    expect(session).toMatchObject({
      habitId: 'habit-1',
      habitTitle: 'Study Java',
      goalId: 'goal-1',
      goalTitle: 'Java Backend',
      durationMinutes: 45,
      resultNote: 'JWT implemented',
      trackingMethod: 'MANUAL',
      status: 'COMPLETED',
      startedAt: '2026-09-22T17:15:00.000Z',
      endedAt: NOW,
    });
  });

  it('logs work for yesterday on that local day', async () => {
    const data = await seed();
    useLocaleStore.setState({ locale: 'ru' });

    const { findByText, findByTestId, queryByTestId } = await renderWithClient(<LogWorkScreen />);

    expect(await findByText('Вчера')).toBeOnTheScreen();
    expect(await findByTestId('log-day-2026-09-16')).toBeOnTheScreen();
    expect(queryByTestId('log-day-2026-09-15')).toBeNull();
    fireEvent.press(await findByTestId('log-day-2026-09-21'));
    fireEvent.changeText(await findByTestId('log-duration'), '45');
    fireEvent.press(await findByText('Сохранить'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.tracking.listSessions()).toEqual([
      expect.objectContaining({
        durationMinutes: 45,
        startedAt: '2026-09-21T17:15:00.000Z',
        endedAt: '2026-09-21T18:00:00.000Z',
      }),
    ]);
  });

  it('logs work at the time it began, for "Best time" in Statistics', async () => {
    const data = await seed();

    const { findByText, findByTestId } = await renderWithClient(<LogWorkScreen />);

    fireEvent.press(await findByTestId('log-day-2026-09-21'));
    fireEvent.changeText(await findByTestId('log-duration'), '45');
    // Digits only: the colon is added while typing.
    fireEvent.changeText(await findByTestId('log-start'), '0700');
    fireEvent.press(await findByText('Save'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.tracking.listSessions()).toEqual([
      expect.objectContaining({ startedAt: '2026-09-21T07:00:00.000Z', endedAt: '2026-09-21T07:45:00.000Z' }),
    ]);
  });

  it('rejects a start time that is malformed or ends the work in the future', async () => {
    const data = await seed();
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse(NOW));
    useLocaleStore.setState({ locale: 'ru' });

    try {
      const { findByText, findByTestId } = await renderWithClient(<LogWorkScreen />);

      fireEvent.changeText(await findByTestId('log-duration'), '45');
      fireEvent.changeText(await findByTestId('log-start'), '7');
      fireEvent.press(await findByText('Сохранить'));
      expect(await findByText('Формат: ЧЧ:мм')).toBeOnTheScreen();

      // 17:30 + 45 min ends at 18:15, after 18:00 now.
      fireEvent.changeText(await findByTestId('log-start'), '1730');
      fireEvent.press(await findByText('Сохранить'));
      expect(await findByText(/Работа не может заканчиваться в будущем/)).toBeOnTheScreen();
    } finally {
      now.mockRestore();
    }
    expect(await data.repositories.tracking.listSessions()).toEqual([]);
  });

  it('rejects out-of-range durations before writing', async () => {
    const data = await seed();

    const { findByText, findByTestId } = await renderWithClient(<LogWorkScreen />);

    fireEvent.changeText(await findByTestId('log-duration'), '2000');
    fireEvent.press(await findByText('Save'));

    expect(await findByText('Between 1 and 1440')).toBeOnTheScreen();
    expect(await data.repositories.tracking.listSessions()).toEqual([]);
  });
});
