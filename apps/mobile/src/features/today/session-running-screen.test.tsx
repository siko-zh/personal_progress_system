import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { SessionRunningScreen } from './session-running-screen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

const session = {
  id: 'session-9',
  taskId: null,
  taskTitle: null,
  habitId: 'habit-1',
  habitTitle: 'Study Spring Boot',
  title: 'Study Spring Boot',
  goalId: 'goal-1',
  goalTitle: 'Junior Java Backend Developer',
  plannedMinutes: 60,
  startedAt: new Date(Date.now() - 37 * 60 * 1000 - 24 * 1000).toISOString(),
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderRunning(body: unknown) {
  globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, body))) as jest.Mock;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<SessionRunningScreen />, { wrapper });
}

describe('SessionRunningScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    mockBack.mockClear();
  });

  it('shows live elapsed time, goal and planned target', async () => {
    const { findByTestId, findByText } = await renderRunning({
      date: '2026-09-25',
      momentum: { score: 40, weekChange: 1, streak: 1, trend7d: 40 },
      todayTasks: [],
      todayHabits: [],
      activeSession: session,
      capacity: { level: 'UNKNOWN', note: '' },
    });

    expect(await findByTestId('session-running')).toBeOnTheScreen();
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Builds toward Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByText('Planned · 60 min')).toBeOnTheScreen();
    const clock = await findByTestId('session-timer-elapsed');
    expect(clock.props.children).toMatch(/^00:37:/);
  });

  it('finishes into the completion flow with duration label', async () => {
    const { findByTestId } = await renderRunning({
      date: '2026-09-25',
      momentum: { score: 40, weekChange: 1, streak: 1, trend7d: 40 },
      todayTasks: [],
      todayHabits: [],
      activeSession: session,
      capacity: { level: 'UNKNOWN', note: '' },
    });

    fireEvent.press(await findByTestId('session-finish'));

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('/complete?sessionId=session-9'),
    );
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('durationLabel=37+min'),
    );
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('habitTitle=Study+Spring+Boot'),
    );
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('sessionTitle=Study+Spring+Boot'),
    );
  });

  it('shows Pomodoro phase state and pauses the running timer', async () => {
    const { findByTestId, findByText } = await renderRunning({
      date: '2026-09-25',
      momentum: { score: 40, weekChange: 1, streak: 1, trend7d: 40 },
      todayTasks: [],
      todayHabits: [],
      activeSession: {
        ...session,
        title: 'Deep implementation',
        focusMode: 'POMODORO',
        currentPhase: 'FOCUS',
        phaseStartedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        phaseElapsedSeconds: 0,
        focusedSeconds: 0,
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        cyclesBeforeLongBreak: 4,
        completedFocusCycles: 0,
        pausedAt: null,
      },
      capacity: { level: 'UNKNOWN', note: '' },
    });

    expect(await findByText('Pomodoro')).toBeOnTheScreen();
    expect(await findByText('Focus 1 of 4')).toBeOnTheScreen();
    const clock = await findByTestId('session-timer-elapsed');
    expect(clock.props.children).toMatch(/^20:0[01]$/);

    fireEvent.press(await findByTestId('session-pause'));
    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/work-sessions/session-9/pause'),
        expect.objectContaining({ method: 'POST' }),
      ),
    );
  });

  it('resumes a paused Pomodoro break', async () => {
    const pausedAt = new Date().toISOString();
    const { findByTestId, findByText } = await renderRunning({
      date: '2026-09-25',
      momentum: { score: 40, weekChange: 1, streak: 1, trend7d: 40 },
      todayTasks: [],
      todayHabits: [],
      activeSession: {
        ...session,
        focusMode: 'POMODORO',
        currentPhase: 'SHORT_BREAK',
        phaseStartedAt: pausedAt,
        phaseElapsedSeconds: 60,
        focusedSeconds: 25 * 60,
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        cyclesBeforeLongBreak: 4,
        completedFocusCycles: 1,
        pausedAt,
      },
      capacity: { level: 'UNKNOWN', note: '' },
    });

    expect(await findByText(/Short break/)).toBeOnTheScreen();
    fireEvent.press(await findByTestId('session-resume'));
    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/work-sessions/session-9/resume'),
        expect.objectContaining({ method: 'POST' }),
      ),
    );

    expect(await findByTestId('session-next-phase')).toBeDisabled();
  });

  it('can skip an active Pomodoro break', async () => {
    const { findByTestId } = await renderRunning({
      date: '2026-09-25',
      momentum: { score: 40, weekChange: 1, streak: 1, trend7d: 40 },
      todayTasks: [],
      todayHabits: [],
      activeSession: {
        ...session,
        focusMode: 'POMODORO',
        currentPhase: 'SHORT_BREAK',
        phaseStartedAt: new Date().toISOString(),
        phaseElapsedSeconds: 60,
        focusedSeconds: 25 * 60,
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        cyclesBeforeLongBreak: 4,
        completedFocusCycles: 1,
        pausedAt: null,
      },
      capacity: { level: 'UNKNOWN', note: '' },
    });

    fireEvent.press(await findByTestId('session-next-phase'));
    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/work-sessions/session-9/next-phase'),
        expect.objectContaining({ method: 'POST' }),
      ),
    );
  });

  it('shows empty state when nothing is running', async () => {
    const { findByText, findByTestId } = await renderRunning({
      date: '2026-09-25',
      momentum: { score: 0, weekChange: 0, streak: 0, trend7d: 0 },
      todayTasks: [],
      todayHabits: [],
      activeSession: null,
      capacity: { level: 'UNKNOWN', note: '' },
    });

    expect(await findByText('No active session')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('session-back-today'));
    expect(mockBack).toHaveBeenCalled();
  });
});
