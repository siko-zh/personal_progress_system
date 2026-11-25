import { fireEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { GoalCreateScreen } from './goal-create-screen';

const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: mockReplace }),
}));

describe('GoalCreateScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
    mockReplace.mockClear();
  });

  it('keeps the form scrollable and keyboard actions reachable', async () => {
    const { getByTestId } = await renderWithClient(<GoalCreateScreen />);
    const form = getByTestId('goal-create-scroll');

    expect(form).toHaveProp('keyboardDismissMode', 'on-drag');
    expect(form).toHaveProp('keyboardShouldPersistTaps', 'handled');
    expect(StyleSheet.flatten(form.props.contentContainerStyle)).toMatchObject({ flexGrow: 1 });
  });

  it('creates a local goal and goes back', async () => {
    const data = await setupTestLocalData();

    const { findByText, findByTestId } = await renderWithClient(<GoalCreateScreen />);

    fireEvent.changeText(await findByTestId('goal-title'), '  Java Backend  ');
    fireEvent.press(await findByText('Create track'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listGoals()).toEqual([
      expect.objectContaining({ title: 'Java Backend', status: 'ACTIVE' }),
    ]);
  });

  it('preselects the first free colour and saves the chosen one', async () => {
    const data = await setupTestLocalData();
    await data.repositories.planning.createGoal({ title: 'First' });

    const { findByText, findByTestId } = await renderWithClient(<GoalCreateScreen />);
    // The goals query may resolve after the picker first renders.
    await waitFor(async () =>
      expect(await findByTestId('track-color-green')).toHaveProp('accessibilityState', { checked: true }),
    );

    fireEvent.press(await findByTestId('track-color-rose'));
    fireEvent.changeText(await findByTestId('goal-title'), 'Second');
    fireEvent.press(await findByText('Create track'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const goals = await data.repositories.planning.listGoals();
    expect(goals.find((goal) => goal.title === 'Second')?.color).toBe('rose');
  });

  it('shows a validation error for an empty title', async () => {
    const data = await setupTestLocalData();

    const { findByText } = await renderWithClient(<GoalCreateScreen />);

    fireEvent.press(await findByText('Create track'));

    expect(await findByText('Enter a title')).toBeOnTheScreen();
    expect(await data.repositories.planning.listGoals()).toEqual([]);
  });

  it('shows storage errors without leaving the form', async () => {
    failLocalData(new Error('Disk is full'));

    const { findByText, findByTestId } = await renderWithClient(<GoalCreateScreen />);

    fireEvent.changeText(await findByTestId('goal-title'), 'x');
    fireEvent.press(await findByText('Create track'));

    expect(await findByText('Disk is full')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('creates the track and opens the new habit form from "Add first habit"', async () => {
    const data = await setupTestLocalData();
    data.useIds('goal-chess');

    const { findByTestId } = await renderWithClient(<GoalCreateScreen />);

    fireEvent.changeText(await findByTestId('goal-title'), 'Chess');
    fireEvent.press(await findByTestId('goal-add-first-habit'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/habits/new?goalId=goal-chess'));
    expect(await data.repositories.planning.listGoals()).toEqual([
      expect.objectContaining({ id: 'goal-chess', title: 'Chess' }),
    ]);
    // New tracks default to «No streak», leaving norm history empty.
    expect(await data.repositories.planning.listGoalStreakNorms('goal-chess')).toEqual([]);
  });

  it('defaults weekly norm to No streak and persists an explicit weekly norm on create', async () => {
    const data = await setupTestLocalData({ now: '2026-10-12T09:00:00.000Z', timezone: 'UTC' });
    data.useIds('goal-chess');

    const { findByTestId, findByText } = await renderWithClient(<GoalCreateScreen />);

    expect(await findByTestId('weekly-norm-off')).toHaveProp('accessibilityState', {
      checked: true,
      disabled: false,
    });
    fireEvent.changeText(await findByTestId('goal-title'), 'Chess');
    fireEvent.press(await findByTestId('weekly-norm-3'));
    fireEvent.press(await findByText('Create track'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listGoalStreakNorms('goal-chess')).toEqual([
      { goalId: 'goal-chess', effectiveWeek: '2026-10-12', weeklyNorm: 3 },
    ]);
  });
});
