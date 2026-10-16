import { fireEvent } from '@testing-library/react-native';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { HistoryScreen } from './history-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

describe('HistoryScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
  });

  it('renders timer and manual sessions with results from local history', async () => {
    const data = await setupTestLocalData({ now: '2026-09-22T10:00:00.000Z' });
    const { planning, tracking } = data.repositories;
    data.useIds('task-1');
    await planning.createTask({ title: 'Kafka consumer' });
    const session = await tracking.startSession({
      taskId: 'task-1',
      title: 'Deep Kafka implementation',
      mode: 'POMODORO',
    });
    for (let cycle = 0; cycle < 3; cycle += 1) {
      data.advanceMinutes(25);
      await tracking.advanceSessionPhase(session.id);
      data.advanceMinutes(5);
      await tracking.advanceSessionPhase(session.id);
    }
    await tracking.completeSession(session.id, { resultNote: 'Consumer implemented' });
    data.setNow('2026-09-22T13:00:00.000Z');
    await tracking.createManualSession({
      startedAt: '2026-09-21T10:00:00.000Z',
      durationMinutes: 30,
    });

    const { findByText } = await renderWithClient(<HistoryScreen />);

    expect(await findByText('History')).toBeOnTheScreen();
    expect(await findByText('Deep Kafka implementation')).toBeOnTheScreen();
    expect(await findByText(/Pomodoro · 3 focus cycles/)).toBeOnTheScreen();
    expect(await findByText('→ Consumer implemented')).toBeOnTheScreen();
    expect(await findByText('No target')).toBeOnTheScreen();
    // Grouped by day with the day's total; a record opens for a correction.
    expect(await findByText(/September 21 · 30m/)).toBeOnTheScreen();
    fireEvent.press(await findByText('No target'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/session-edit', params: { id: expect.any(String) } });
  });

  it('shows an empty state without sessions', async () => {
    await setupTestLocalData();

    const { findByText, findByTestId } = await renderWithClient(<HistoryScreen />);

    expect(await findByText('No sessions yet')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('log-work-empty'));

    expect(mockPush).toHaveBeenCalledWith('/log');
  });

  it('shows an error with retry when local history cannot be read', async () => {
    failLocalData();

    const { findByText } = await renderWithClient(<HistoryScreen />);

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
