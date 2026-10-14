import { fireEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { GoalCreateScreen } from './goal-create-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

describe('GoalCreateScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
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
});
