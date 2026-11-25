import { fireEvent, waitFor } from '@testing-library/react-native';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { ProgressScreen } from './progress-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

// Tuesday; the current week started on Monday 21 September.
const NOW = '2026-09-22T12:00:00.000Z';

/** 300 focused minutes in four sessions: 255 linked to the goal, 120 this week. */
async function seedProgress({ withSessions = true } = {}) {
  const data = await setupTestLocalData({ now: NOW });
  const { planning, tracking } = data.repositories;
  data.useIds('goal-1', 'area-1', 'task-1');
  await planning.createGoal({ title: 'Java Backend', description: 'Become job-ready' });
  await planning.createArea({ goalId: 'goal-1', title: 'Spring' });
  await planning.createTask({ title: 'Security module', areaId: 'area-1' });
  if (!withSessions) return data;
  for (const [startedAt, durationMinutes, resultNote] of [
    ['2026-09-21T09:00:00.000Z', 120, undefined],
    ['2026-09-20T10:00:00.000Z', 45, 'JWT flow implemented'],
    ['2026-09-16T10:00:00.000Z', 90, undefined],
  ] as const) {
    await tracking.createManualSession({ taskId: 'task-1', startedAt, durationMinutes, resultNote });
  }
  await tracking.createManualSession({ startedAt: '2026-07-01T10:00:00.000Z', durationMinutes: 45 });
  return data;
}

describe('ProgressScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
  });

  it('renders totals, goal trajectory, milestones and heatmap from local data', async () => {
    await seedProgress();

    const { findAllByText, findByText, findByTestId, queryByTestId, queryByText } = await renderWithClient(<ProgressScreen />);

    expect(await findByText('Progress')).toBeOnTheScreen();
    expect(await findByTestId('total-effort')).toHaveTextContent('5h');
    expect(await findByTestId('progress-goal-goal-1')).toBeOnTheScreen();
    expect(await findByTestId('goal-effort-goal-1')).toHaveTextContent('4h 15m');
    expect(await findByText('JWT flow implemented')).toBeOnTheScreen();
    expect(await findByText('Contribution history')).toBeOnTheScreen();
    expect(await findByTestId('heatmap-day-2026-09-21')).toBeOnTheScreen();
    // The map is labelled like a calendar and explains its scale.
    expect(await findByText('Mon')).toBeOnTheScreen();
    expect(await findByText('Wed')).toBeOnTheScreen();
    expect((await findAllByText('Sep')).length).toBeGreaterThan(0);
    expect(await findByTestId('heatmap-legend')).toHaveTextContent(/Less.*More/);
    // Momentum lives on Today and each track's week in Statistics (UXB015).
    expect(queryByTestId('momentum-score')).toBeNull();
    expect(queryByText('2h')).toBeNull();
  });

  it('opens a goal hierarchy and profile settings', async () => {
    await seedProgress();
    const { findByTestId } = await renderWithClient(<ProgressScreen />);

    fireEvent.press(await findByTestId('progress-goal-goal-1'));
    const settingsButton = await findByTestId('open-profile');
    expect(settingsButton).toHaveStyle({ width: 40, height: 40 });
    expect(settingsButton).toHaveProp('hitSlop', 4);
    fireEvent.press(settingsButton);

    expect(mockPush).toHaveBeenCalledWith('/goals?goalId=goal-1');
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  it('shows day details on tap', async () => {
    await seedProgress();
    const { findByText, findByTestId } = await renderWithClient(<ProgressScreen />);

    const heatmapDay = await findByTestId('heatmap-day-2026-09-16');
    expect(heatmapDay).toHaveProp('hitSlop', 14);
    fireEvent.press(heatmapDay);

    expect(await findByText('Wednesday, September 16')).toBeOnTheScreen();
    expect(await findByText('Focused')).toBeOnTheScreen();
    expect(await findByText('1h 30m')).toBeOnTheScreen();
  });

  it('agrees counts with their nouns and reads dates in Russian', async () => {
    const data = await setupTestLocalData({ now: NOW });
    await data.repositories.tracking.createManualSession({
      startedAt: '2026-09-21T09:00:00.000Z',
      durationMinutes: 30,
      resultNote: 'First step',
    });
    useLocaleStore.setState({ locale: 'ru' });

    const { findByText, findByTestId } = await renderWithClient(<ProgressScreen />);

    expect(await findByTestId('progress-summary')).toHaveTextContent('в среднем 30 мин в день · 1 активный день');
    fireEvent.press(await findByTestId('heatmap-day-2026-09-21'));
    expect(await findByText('Понедельник, 21 сентября')).toBeOnTheScreen();
  });

  it('shows a growth state for an empty history', async () => {
    await seedProgress({ withSessions: false });

    const { findByText } = await renderWithClient(<ProgressScreen />);

    expect(await findByText('Your history starts with one action.')).toBeOnTheScreen();
    expect(await findByText('Tracks')).toBeOnTheScreen();
  });

  it('switches history range over local evidence', async () => {
    const data = await seedProgress();
    await data.repositories.tracking.createManualSession({
      startedAt: '2026-05-01T10:00:00.000Z',
      durationMinutes: 60,
    });
    const { findByText, findByTestId } = await renderWithClient(<ProgressScreen />);

    expect(await findByTestId('total-effort')).toHaveTextContent('5h');
    fireEvent.press(await findByText('6 months'));

    await waitFor(async () =>
      expect(await findByTestId('total-effort')).toHaveTextContent('6h'),
    );
  });

  it('shows an error with retry on failure', async () => {
    failLocalData();

    const { findByText } = await renderWithClient(<ProgressScreen />);

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });

  it('shows StreakBadge and weekly norm on track cards in Progress', async () => {
    const data = await seedProgress();
    const [goal] = await data.repositories.planning.listGoals();
    await data.repositories.planning.setGoalStreakNorm(goal.id, '2026-09-21', 3);

    const { findByTestId } = await renderWithClient(<ProgressScreen />);

    expect(await findByTestId(`progress-goal-streak-${goal.id}`)).toHaveTextContent(/2 days/);
    expect(await findByTestId(`progress-goal-${goal.id}`)).toHaveTextContent(/weekly norm 1 of 3/);
  });
});
