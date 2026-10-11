import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { SkipTaskScreen } from './skip-task-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => ({ taskId: 'task-1' }),
}));

async function seedTask() {
  const data = await setupTestLocalData();
  data.useIds('task-1');
  await data.repositories.planning.createTask({ title: 'Kafka consumer', estimatedMinutes: 90 });
  return data;
}

describe('SkipTaskScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it('skips with a chosen reason from the fixed vocabulary', async () => {
    const data = await seedTask();

    const { findByText, findByTestId } = await renderWithClient(<SkipTaskScreen />);

    expect(await findByText('Did not know what to do')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('skip-reason-NO_TIME'));
    fireEvent.press(await findByText('Confirm skip'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.getTask('task-1')).toMatchObject({
      status: 'SKIPPED',
      skipReason: 'NO_TIME',
      completedAt: null,
    });
  });

  it('reopens an already skipped task and clears the reason', async () => {
    const data = await seedTask();
    await data.repositories.planning.updateTask('task-1', {
      status: 'SKIPPED',
      skipReason: 'NO_TIME',
    });

    const { findByText } = await renderWithClient(<SkipTaskScreen />);

    expect(
      await findByText(
        'Skipped today. Your previous progress is still intact. Momentum may dip slightly, but you can restore the pace tomorrow.',
      ),
    ).toBeOnTheScreen();
    expect(await findByText('Reason: No time')).toBeOnTheScreen();
    fireEvent.press(await findByText('Reopen task'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.getTask('task-1')).toMatchObject({
      status: 'TODO',
      skipReason: null,
    });
  });
});
