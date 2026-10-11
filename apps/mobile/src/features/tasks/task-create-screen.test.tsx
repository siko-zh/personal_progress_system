import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { renderWithClient } from '@/testing/render';
import { TaskCreateScreen } from './task-create-screen';

const mockBack = jest.fn();
const mockDismissTo = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, dismissTo: mockDismissTo }),
}));

describe('TaskCreateScreen', () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockDismissTo.mockClear();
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
