import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { FocusCreateScreen } from './focus-create-screen';

const mockReplace = jest.fn();
let mockParams: { taskId?: string; habitId?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

async function seed() {
  const data = await setupTestLocalData();
  data.useIds('task-1');
  await data.repositories.planning.createTask({
    title: 'Implement focus mode',
    estimatedMinutes: 50,
  });
  return data;
}

describe('FocusCreateScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockParams = {};
    useLocaleStore.setState({ locale: 'en' });
  });

  it("plans the person's own session length and offers no yes / no habits", async () => {
    const data = await seed();
    await data.repositories.workspace.update({ profile: { defaultSessionMinutes: 50 } });
    data.useIds('habit-sleep');
    await data.repositories.planning.createHabit({ title: 'Sleep early', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });

    const { findByTestId, queryByTestId } = await renderWithClient(<FocusCreateScreen />);

    expect(await findByTestId('focus-planned')).toHaveProp('value', '50');
    expect(queryByTestId('focus-habit-habit-sleep')).toBeNull();
  });

  it('starts a linked Pomodoro with configurable durations', async () => {
    const data = await seed();

    const { findByTestId } = await renderWithClient(<FocusCreateScreen />);

    fireEvent.press(await findByTestId('focus-mode-pomodoro'));
    fireEvent.press(await findByTestId('focus-task-task-1'));
    fireEvent.changeText(await findByTestId('focus-title'), 'Deep implementation');
    fireEvent.changeText(await findByTestId('focus-block-minutes'), '30');
    fireEvent.press(await findByTestId('focus-start'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      taskId: 'task-1',
      habitId: null,
      title: 'Deep implementation',
      focusMode: 'POMODORO',
      plannedMinutes: 25,
      focusMinutes: 30,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      cyclesBeforeLongBreak: 4,
      currentPhase: 'FOCUS',
    });
  });

  it('rejects invalid duration values before starting a session', async () => {
    const data = await seed();

    const { findByTestId, findByText } = await renderWithClient(<FocusCreateScreen />);

    fireEvent.changeText(await findByTestId('focus-planned'), '0');
    fireEvent.press(await findByTestId('focus-start'));

    expect(await findByText('Enter valid focus durations')).toBeOnTheScreen();
    expect(await data.repositories.tracking.getActiveSession()).toBeNull();
  });

  it('explains that only one session can run at a time', async () => {
    const data = await seed();
    await data.repositories.tracking.startSession({});

    const { findByTestId, findByText } = await renderWithClient(<FocusCreateScreen />);

    fireEvent.press(await findByTestId('focus-start'));

    expect(await findByText('Another session is already running.')).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('preselects a task passed through a widget deep link', async () => {
    const data = await seed();
    mockParams = { taskId: 'task-1' };

    const { findByTestId } = await renderWithClient(<FocusCreateScreen />);

    fireEvent.press(await findByTestId('focus-start'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      taskId: 'task-1',
      habitId: null,
    });
  });

  it('preselects a timed habit passed through a widget deep link', async () => {
    const data = await seed();
    data.useIds('habit-java');
    await data.repositories.planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 45,
      targetUnit: 'MINUTES',
    });
    mockParams = { habitId: 'habit-java' };

    const { findByTestId } = await renderWithClient(<FocusCreateScreen />);

    fireEvent.press(await findByTestId('focus-start'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      taskId: null,
      habitId: 'habit-java',
    });
  });
});
