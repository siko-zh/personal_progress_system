import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { themeForScheme } from '@/theme';
import { SessionRunningScreen } from './session-running-screen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

const minutesAgo = (minutes: number, seconds = 0) =>
  new Date(Date.now() - minutes * 60_000 - seconds * 1000).toISOString();

async function seedHabit(now: string): Promise<TestLocalData> {
  const data = await setupTestLocalData({ now });
  const { planning } = data.repositories;
  data.useIds('goal-1');
  await planning.createGoal({ title: 'Junior Java Backend Developer' });
  data.useIds('habit-1');
  await planning.createHabit({
    title: 'Study Spring Boot',
    goalId: 'goal-1',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  return data;
}

describe('SessionRunningScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    mockBack.mockClear();
  });

  it('shows live elapsed time, goal and planned target', async () => {
    const data = await seedHabit(minutesAgo(37, 24));
    await data.repositories.tracking.startSession({ habitId: 'habit-1' });

    const { findByTestId, findByText } = await renderWithClient(<SessionRunningScreen />);

    expect(await findByTestId('session-running')).toBeOnTheScreen();
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Builds toward Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByText('Planned · 60 min')).toBeOnTheScreen();
    const clock = await findByTestId('session-timer-elapsed');
    expect(clock.props.children).toMatch(/^00:37:/);
  });

  it('finishes into the completion flow with duration label', async () => {
    const data = await seedHabit(minutesAgo(37, 24));
    data.useIds('session-9');
    await data.repositories.tracking.startSession({ habitId: 'habit-1' });

    const { findByTestId } = await renderWithClient(<SessionRunningScreen />);

    fireEvent.press(await findByTestId('session-finish'));

    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('/complete?sessionId=session-9'));
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('durationLabel=37+min'));
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('habitTitle=Study+Spring+Boot'));
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('sessionTitle=Study+Spring+Boot'),
    );
  });

  it('shows Pomodoro phase state and pauses the running timer offline', async () => {
    const data = await seedHabit(minutesAgo(5));
    const session = await data.repositories.tracking.startSession({
      habitId: 'habit-1',
      title: 'Deep implementation',
      mode: 'POMODORO',
    });

    const { findByTestId, findByText } = await renderWithClient(<SessionRunningScreen />);

    expect(await findByText('Pomodoro')).toBeOnTheScreen();
    expect(await findByText('Focus 1 of 4')).toBeOnTheScreen();
    const clock = await findByTestId('session-timer-elapsed');
    expect(clock.props.children).toMatch(/^(19:59|20:0[01])$/);

    data.setNow(new Date().toISOString());
    fireEvent.press(await findByTestId('session-pause'));

    expect(await findByTestId('session-resume')).toBeOnTheScreen();
    const paused = await data.repositories.tracking.getSession(session.id);
    expect(paused?.pausedAt).not.toBeNull();
    expect(paused?.focusedSeconds).toBeGreaterThanOrEqual(299);
  });

  it('resumes a paused Pomodoro break', async () => {
    const data = await seedHabit(minutesAgo(26));
    const { tracking } = data.repositories;
    const session = await tracking.startSession({ habitId: 'habit-1', mode: 'POMODORO' });
    data.setNow(minutesAgo(1));
    await tracking.advanceSessionPhase(session.id);
    await tracking.pauseSession(session.id);
    data.setNow(new Date().toISOString());

    const { findByTestId, findByText } = await renderWithClient(<SessionRunningScreen />);

    expect(await findByText(/Short break/)).toBeOnTheScreen();
    expect(await findByTestId('session-next-phase')).toBeDisabled();
    fireEvent.press(await findByTestId('session-resume'));

    expect(await findByTestId('session-pause')).toBeOnTheScreen();
    await waitFor(() => expect(tracking.getSession(session.id)).resolves.toMatchObject({
      pausedAt: null,
      currentPhase: 'SHORT_BREAK',
    }));
  });

  it('makes Resume the main action when a finished phase is paused', async () => {
    const data = await seedHabit(minutesAgo(26));
    const { tracking } = data.repositories;
    const session = await tracking.startSession({ habitId: 'habit-1', mode: 'POMODORO' });
    data.setNow(new Date().toISOString());
    await tracking.pauseSession(session.id);

    const { findByTestId } = await renderWithClient(<SessionRunningScreen />);
    const { accentCta } = themeForScheme('light').colors;

    expect(await findByTestId('session-resume')).toHaveStyle({ backgroundColor: accentCta });
    expect(await findByTestId('session-next-phase')).not.toHaveStyle({ backgroundColor: accentCta });
    expect(await findByTestId('session-next-phase')).toBeDisabled();
  });

  it('can skip an active Pomodoro break', async () => {
    const data = await seedHabit(minutesAgo(26));
    const { tracking } = data.repositories;
    const session = await tracking.startSession({ habitId: 'habit-1', mode: 'POMODORO' });
    data.setNow(minutesAgo(1));
    await tracking.advanceSessionPhase(session.id);
    data.setNow(new Date().toISOString());

    const { findByTestId, findByText } = await renderWithClient(<SessionRunningScreen />);

    fireEvent.press(await findByTestId('session-next-phase'));

    expect(await findByText('Focus 2 of 4')).toBeOnTheScreen();
    expect(await tracking.getSession(session.id)).toMatchObject({
      currentPhase: 'FOCUS',
      completedFocusCycles: 1,
    });
  });

  it('shows empty state when nothing is running', async () => {
    await seedHabit(new Date().toISOString());

    const { findByText, findByTestId } = await renderWithClient(<SessionRunningScreen />);

    expect(await findByText('No active session')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('session-back-today'));
    expect(mockBack).toHaveBeenCalled();
  });
});
