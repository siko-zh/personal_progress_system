import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { renderWithClient } from '@/testing/render';
import { TaskCreateScreen } from './task-create-screen';

const mockBack = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: { goalId?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, dismissTo: mockDismissTo }),
  useLocalSearchParams: () => mockParams,
}));

describe('TaskCreateScreen', () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockDismissTo.mockClear();
    mockParams = {};
  });

  it('adds a task to the track it was opened from and returns there', async () => {
    const data = await setupTestLocalData();
    data.useIds('goal-java', 'goal-diploma');
    await data.repositories.planning.createGoal({ title: 'Java' });
    await data.repositories.planning.createGoal({ title: 'Diploma' });
    mockParams = { goalId: 'goal-diploma' };
    const { getByTestId, findByTestId } = await renderWithClient(<TaskCreateScreen />);

    expect(await findByTestId('task-track-goal-diploma')).toHaveProp('accessibilityState', {
      selected: true,
      disabled: false,
    });
    await fireEvent.changeText(getByTestId('task-title'), 'Write chapter 2.1');
    await fireEvent.press(getByTestId('task-save'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockDismissTo).not.toHaveBeenCalled();
    expect(await data.repositories.planning.listTasks({ goalId: 'goal-diploma' })).toEqual([
      expect.objectContaining({ title: 'Write chapter 2.1' }),
    ]);
  });

  it('captures a schedulable local task and returns to Calendar', async () => {
    const data = await setupTestLocalData();
    const { getByTestId } = await renderWithClient(<TaskCreateScreen />);

    await fireEvent.changeText(getByTestId('task-title'), 'Draft outline');
    await fireEvent.changeText(getByTestId('task-estimate'), '45');
    await fireEvent.press(getByTestId('task-save'));

    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/calendar'));
    expect(await data.repositories.planning.listTasks()).toEqual([
      expect.objectContaining({
        title: 'Draft outline',
        estimatedMinutes: 45,
        status: 'TODO',
        scheduledStart: null,
      }),
    ]);
  });
});
