import { act, fireEvent, waitFor } from '@testing-library/react-native';

import * as analytics from '@/features/analytics/analytics-read-model';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { SessionCompleteScreen } from './session-complete-screen';

const mockBack = jest.fn();
const mockDismissTo = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, dismissTo: mockDismissTo }),
  useLocalSearchParams: () => ({
    sessionId: 'session-1',
    taskId: 'task-1',
    habitTitle: 'Study Spring Boot',
    goalTitle: 'Junior Java Backend Developer',
    durationLabel: '52 min',
    focusedMinutes: '52',
  }),
}));

const STARTED = '2026-09-22T09:00:00.000Z';
const FINISHED = '2026-09-22T09:52:00.000Z';

async function seedRunningSession(): Promise<TestLocalData> {
  const data = await setupTestLocalData({ now: STARTED });
  const { planning, tracking } = data.repositories;
  data.useIds('goal-1', 'habit-1', 'task-1', 'session-1');
  await planning.createGoal({ title: 'Junior Java Backend Developer' });
  await planning.createHabit({
    title: 'Study Spring Boot',
    goalId: 'goal-1',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
  });
  await planning.createTask({ title: 'JWT filter', habitId: 'habit-1' });
  await tracking.startSession({ taskId: 'task-1' });
  data.setNow(FINISHED);
  return data;
}

describe('SessionCompleteScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
    mockDismissTo.mockClear();
  });

  it('saves a corrected duration when the timer ran longer than the work', async () => {
    const data = await seedRunningSession();

    const { findByText, findByTestId } = await renderWithClient(<SessionCompleteScreen />);

    fireEvent.press(await findByTestId('session-duration-edit'));
    expect(await findByTestId('session-duration-input')).toHaveProp('value', '52');
    fireEvent.changeText(await findByTestId('session-duration-input'), '0');
    fireEvent.press(await findByText('Save contribution'));
    expect(await findByText('Between 1 and 1440')).toBeOnTheScreen();
    expect(await data.repositories.tracking.getActiveSession()).not.toBeNull();

    fireEvent.changeText(await findByTestId('session-duration-input'), '30');
    fireEvent.press(await findByText('Save contribution'));

    expect(await findByTestId('session-saved-moment')).toBeOnTheScreen();
    expect(await findByText('+30 min contributed')).toBeOnTheScreen();
    expect(await data.repositories.tracking.getSession('session-1')).toMatchObject({
      status: 'COMPLETED',
      durationMinutes: 30,
      focusedSeconds: 52 * 60,
    });
  });

  it('completes with a result, closes the task and shows the contribution moment', async () => {
    const data = await seedRunningSession();

    const { findByText, findByTestId, queryByTestId } = await renderWithClient(<SessionCompleteScreen />);

    fireEvent.changeText(await findByTestId('session-result'), 'JWT implemented');
    fireEvent.press(await findByTestId('session-complete-task'));
    expect(await findByText('52 min')).toBeOnTheScreen();
    fireEvent.press(await findByText('Save contribution'));

    expect(await findByTestId('session-saved-moment')).toBeOnTheScreen();
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByText('+52 min contributed')).toBeOnTheScreen();
    // This week's figures come from the report refreshed by the save.
    expect(await findByTestId('session-saved-moment-week-minutes')).toHaveTextContent('52 min');
    expect(await findByTestId('session-saved-moment-week-sessions')).toHaveTextContent('1');
    expect(queryByTestId('session-saved-moment-session')).toBeNull();
    // 22 September 2026 is a Tuesday.
    expect(await findByTestId('session-saved-moment-day-2-active')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();

    const { tracking, planning } = data.repositories;
    expect(await tracking.getSession('session-1')).toMatchObject({
      status: 'COMPLETED',
      durationMinutes: 52,
      resultNote: 'JWT implemented',
      endedAt: FINISHED,
    });
    expect(await planning.getTask('task-1')).toMatchObject({
      status: 'COMPLETED',
      completedAt: FINISHED,
    });

    fireEvent.press(await findByTestId('session-saved-done'));
    // Back would land on the now empty timer screen; Today is the destination.
    expect(mockDismissTo).toHaveBeenCalledWith('/');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('keeps the fresh weekly report on screen while it refetches', async () => {
    await seedRunningSession();
    const { client, findByTestId, getByTestId } = await renderWithClient(<SessionCompleteScreen />);

    fireEvent.press(await findByTestId('session-save'));
    await findByTestId('session-saved-moment-week');

    const pending = jest.spyOn(analytics, 'loadWeeklyReport').mockReturnValue(new Promise(() => {}));
    await act(async () => {
      void client.refetchQueries({ queryKey: ['analytics', 'weekly'] });
    });
    await waitFor(() => expect(pending).toHaveBeenCalled());

    expect(client.isFetching({ queryKey: ['analytics', 'weekly'] })).toBe(1);
    expect(getByTestId('session-saved-moment-week')).toBeOnTheScreen();
    pending.mockRestore();
  });

  it('discards the session only after explicit confirmation', async () => {
    const data = await seedRunningSession();

    const { findByText, findByTestId } = await renderWithClient(<SessionCompleteScreen />);

    fireEvent.press(await findByText('Discard session'));
    expect(await findByText('Delete 52 min of work?')).toBeOnTheScreen();
    expect(await data.repositories.tracking.getSession('session-1')).toMatchObject({
      status: 'RUNNING',
    });

    fireEvent.press(await findByTestId('session-discard-confirm-button'));

    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/'));
    expect(await data.repositories.tracking.getSession('session-1')).toMatchObject({
      status: 'ABANDONED',
      durationMinutes: null,
    });
    expect(await data.repositories.planning.getTask('task-1')).toMatchObject({ status: 'TODO' });
  });

  it('shows a local validation error instead of losing the result', async () => {
    const data = await seedRunningSession();
    await data.repositories.tracking.abandonSession('session-1');

    const { findByText } = await renderWithClient(<SessionCompleteScreen />);

    fireEvent.press(await findByText('Save contribution'));

    expect(await findByText('This session has already finished.')).toBeOnTheScreen();
  });
});
