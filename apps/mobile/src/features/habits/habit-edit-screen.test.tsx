import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { mockAiRelay } from '@/testing/ai-relay';
import { renderWithClient } from '@/testing/render';
import { HabitEditScreen } from './habit-edit-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => ({ id: 'habit-1' }),
}));

async function seedHabit() {
  const data = await setupTestLocalData({ now: '2026-09-22T18:00:00.000Z' });
  const { planning, tracking } = data.repositories;
  data.useIds('goal-1', 'habit-1');
  await planning.createGoal({ title: 'Java Backend' });
  await planning.createHabit({
    title: 'Study Java',
    goalId: 'goal-1',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  await tracking.upsertHabitEntry({
    habitId: 'habit-1',
    localDate: '2026-09-21',
    status: 'DONE',
    value: 60,
  });
  await tracking.upsertHabitEntry({
    habitId: 'habit-1',
    localDate: '2026-09-22',
    status: 'MINIMUM',
    value: 25,
  });
  return data;
}

/** Presses outside the query so React flushes the update before the next lookup. */
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await act(async () => {
    fireEvent.press(element);
  });
}

describe('HabitEditScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it('shows the goal link and accumulated local entries', async () => {
    await seedHabit();

    const { findByTestId, findByText } = await renderWithClient(<HabitEditScreen />);

    expect(await findByTestId('habit-summary-title')).toHaveTextContent('Study Java');
    expect(await findByTestId('habit-goal')).toHaveTextContent('Java Backend');
    expect(await findByText('85')).toBeOnTheScreen();
    expect(await findByTestId('history-2026-09-21')).toBeOnTheScreen();
    expect(await findByText('2026-09-22 · Minimum · 25')).toBeOnTheScreen();
  });

  it('saves updated targets without rewriting recorded entries', async () => {
    const data = await seedHabit();

    const { findByText, findByTestId } = await renderWithClient(<HabitEditScreen />);

    fireEvent.changeText(await findByTestId('habit-normal'), '90');
    fireEvent.press(await findByText('Save'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const { planning, tracking } = data.repositories;
    expect(await planning.getHabit('habit-1')).toMatchObject({ normalTarget: 90 });
    expect(await planning.listHabitRevisions('habit-1')).toEqual([
      expect.objectContaining({
        version: 1,
        changedFields: ['normalTarget'],
        previousValues: { normalTarget: 60 },
        newValues: { normalTarget: 90 },
        source: 'USER_UI',
      }),
    ]);
    expect((await tracking.listHabitEntries('habit-1')).map((entry) => entry.value)).toEqual([
      60, 25,
    ]);
  });

  it('archives the habit', async () => {
    const data = await seedHabit();

    const { findByText, findByTestId } = await renderWithClient(<HabitEditScreen />);

    expect(await findByTestId('habit-title')).toBeOnTheScreen();
    fireEvent.press(await findByText('Archive habit'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.getHabit('habit-1')).toMatchObject({ active: false });
  });

  it('proposes and confirms a natural-language change', async () => {
    const data = await seedHabit();
    mockAiRelay(() => ({ changes: { normalTarget: 90 } }));

    const { findByTestId } = await renderWithClient(<HabitEditScreen />);

    fireEvent.changeText(await findByTestId('habit-change-input'), 'Make it 90 minutes');
    fireEvent.press(await findByTestId('habit-change-submit'));

    expect(await findByTestId('change-diff-normalTarget')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('change-edit'));
    fireEvent.changeText(await findByTestId('change-field-normalTarget'), '95');
    fireEvent.press(await findByTestId('change-confirm'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.getHabit('habit-1')).toMatchObject({ normalTarget: 95 });
    expect((await data.repositories.tracking.listHabitEntries('habit-1')).map((entry) => entry.value)).toEqual([60, 25]);
  });

  it('rejects a stale natural-language change instead of overwriting a newer edit', async () => {
    const data = await seedHabit();
    mockAiRelay(() => ({ changes: { normalTarget: 90 } }));
    const { findByText, findByTestId } = await renderWithClient(<HabitEditScreen />);

    fireEvent.changeText(await findByTestId('habit-change-input'), 'Make it 90 minutes');
    fireEvent.press(await findByTestId('habit-change-submit'));
    expect(await findByTestId('change-diff-normalTarget')).toBeOnTheScreen();

    await data.repositories.planning.updateHabit('habit-1', { normalTarget: 75 });
    fireEvent.press(await findByTestId('change-confirm'));

    expect(
      await findByText('The habit changed after this proposal was created. Request a new proposal.'),
    ).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    expect(await data.repositories.planning.getHabit('habit-1')).toMatchObject({ normalTarget: 75 });
  });

  it('moves a daily habit to chosen weekdays and records the revision', async () => {
    const data = await seedHabit();
    const { findByTestId, findByText } = await renderWithClient(<HabitEditScreen />);

    await press(await findByTestId('habit-advanced-toggle'));
    await press(await findByTestId('habit-cadence-weekdays'));
    await press(await findByTestId('habit-weekday-2'));
    await press(await findByTestId('habit-weekday-4'));
    await press(await findByText('Save'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const { planning, tracking } = data.repositories;
    expect(await planning.getHabit('habit-1')).toMatchObject({
      measurementType: 'TIME',
      normalTarget: 60,
      frequencyType: 'TIMES_PER_WEEK',
      frequencyConfig: '{"times":2,"days":[2,4]}',
    });
    expect(await planning.listHabitRevisions('habit-1')).toEqual([
      expect.objectContaining({ changedFields: ['frequencyType', 'frequencyConfig'] }),
    ]);
    expect(await tracking.listHabitEntries('habit-1')).toHaveLength(2);
  });

});
