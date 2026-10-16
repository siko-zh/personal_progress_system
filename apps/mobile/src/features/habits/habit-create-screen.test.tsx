import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { TextInput } from 'react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { HabitCreateScreen } from './habit-create-screen';

const mockBack = jest.fn();
let mockParams: Record<string, string> = { goalId: 'goal-1' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

async function seedArea() {
  const data = await setupTestLocalData();
  data.useIds('goal-1', 'area-1');
  await data.repositories.planning.createGoal({ title: 'Java Backend' });
  await data.repositories.planning.createArea({ goalId: 'goal-1', title: 'Spring' });
  return data;
}

/** Presses outside the query so React flushes the update before the next lookup. */
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await act(async () => {
    fireEvent.press(element);
  });
}

describe('HabitCreateScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
    mockParams = { goalId: 'goal-1' };
  });

  it("suggests the person's own session lengths from onboarding", async () => {
    const data = await seedArea();
    await data.repositories.workspace.update({
      profile: { defaultSessionMinutes: 30, minimumSessionMinutes: 10 },
    });

    const { findByTestId } = await renderWithClient(<HabitCreateScreen />);

    expect(await findByTestId('habit-normal')).toHaveProp('value', '30');
    expect(await findByTestId('habit-minimum')).toHaveProp('value', '10');
    expect(await findByTestId('habit-normal')).toHaveProp('selectTextOnFocus', true);
  });

  it('creates a TIME habit with targets in the track it was opened from', async () => {
    const data = await seedArea();

    const { findByText, findByTestId } = await renderWithClient(<HabitCreateScreen />);

    fireEvent.changeText(await findByTestId('habit-title'), 'Study Java');
    fireEvent.press(await findByText('Create habit'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({
        title: 'Study Java',
        goalId: 'goal-1',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        minimumTarget: 20,
        targetUnit: 'MINUTES',
        active: true,
      }),
    ]);
  });

  it('asks for the track when opened from quick add with several tracks', async () => {
    const data = await seedArea();
    data.useIds('goal-2');
    await data.repositories.planning.createGoal({ title: 'English' });
    mockParams = {};

    const { findByText, findByTestId } = await renderWithClient(<HabitCreateScreen />);

    expect(await findByTestId('habit-track-none')).toHaveProp('accessibilityState', expect.objectContaining({ selected: true }));
    fireEvent.changeText(await findByTestId('habit-title'), 'Words');
    await press(await findByTestId('habit-track-goal-2'));
    fireEvent.press(await findByText('Create habit'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({ title: 'Words', goalId: 'goal-2' }),
    ]);
  });

  it('rejects minimum above normal before writing', async () => {
    const data = await seedArea();

    const { findByText, findByTestId } = await renderWithClient(<HabitCreateScreen />);

    fireEvent.changeText(await findByTestId('habit-title'), 'Study Java');
    fireEvent.changeText(await findByTestId('habit-normal'), '20');
    fireEvent.changeText(await findByTestId('habit-minimum'), '60');
    fireEvent.press(await findByText('Create habit'));

    expect(await findByText('Minimum must not exceed normal')).toBeOnTheScreen();
    expect(await data.repositories.planning.listHabits()).toEqual([]);
  });

  it('focuses the first invalid field when saving fails and closes on Cancel', async () => {
    await seedArea();
    const focus = jest.spyOn(TextInput.prototype, 'focus');
    try {
      const { findByTestId, findByText } = await renderWithClient(<HabitCreateScreen />);

      fireEvent.changeText(await findByTestId('habit-minimum'), '600');
      const submit = await findByText('Create habit');
      focus.mockClear();
      await press(submit);

      expect(await findByText('Title is required')).toBeOnTheScreen();
      expect(await findByText('Minimum must not exceed normal')).toBeOnTheScreen();
      // The title is above the minimum, so it is the one brought into view and focused.
      const focused = focus.mock.contexts.map((input) => (input as { props: { testID?: string } }).props.testID);
      expect([...new Set(focused)]).toEqual(['habit-title']);

      await press(await findByText('Cancel'));
      expect(mockBack).toHaveBeenCalled();
    } finally {
      focus.mockRestore();
    }
  });

  it('creates a count habit for a number of days a week from the Advanced block', async () => {
    const data = await seedArea();
    const { findByTestId, findByText } = await renderWithClient(<HabitCreateScreen />);

    fireEvent.changeText(await findByTestId('habit-title'), 'LeetCode');
    await press(await findByTestId('habit-advanced-toggle'));
    await press(await findByTestId('habit-kind-count'));
    await press(await findByTestId('habit-cadence-weekly_times'));
    expect(await findByText('Normal day (times)')).toBeOnTheScreen();
    fireEvent.changeText(await findByTestId('habit-normal'), '2');
    fireEvent.changeText(await findByTestId('habit-minimum'), '1');
    fireEvent.changeText(await findByTestId('habit-times-per-week'), '4');
    await press(await findByText('Create habit'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({
        title: 'LeetCode',
        measurementType: 'COUNT',
        targetUnit: 'TIMES',
        normalTarget: 2,
        minimumTarget: 1,
        frequencyType: 'TIMES_PER_WEEK',
        frequencyConfig: '{"times":4}',
      }),
    ]);
  });

  it('creates a yes/no habit pinned to chosen weekdays without targets', async () => {
    const data = await seedArea();
    const { findByTestId, findByText, queryByTestId } = await renderWithClient(<HabitCreateScreen />);

    fireEvent.changeText(await findByTestId('habit-title'), 'English club');
    await press(await findByTestId('habit-advanced-toggle'));
    await press(await findByTestId('habit-kind-boolean'));
    expect(queryByTestId('habit-normal')).toBeNull();
    await press(await findByTestId('habit-cadence-weekdays'));
    await press(await findByText('Create habit'));
    expect(await findByText('Choose at least one day')).toBeOnTheScreen();

    await press(await findByTestId('habit-weekday-3'));
    await press(await findByTestId('habit-weekday-1'));
    await press(await findByText('Create habit'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({
        measurementType: 'BOOLEAN',
        normalTarget: null,
        minimumTarget: null,
        targetUnit: null,
        frequencyType: 'TIMES_PER_WEEK',
        frequencyConfig: '{"times":2,"days":[1,3]}',
      }),
    ]);
  });

});
