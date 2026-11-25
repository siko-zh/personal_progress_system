import { fireEvent, waitFor } from '@testing-library/react-native';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { GoalsScreen } from './goals-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

const NOW = '2026-09-22T12:00:00.000Z';

async function seedGoal({ withArea = true } = {}): Promise<TestLocalData> {
  const data = await setupTestLocalData({ now: NOW });
  const { planning, tracking } = data.repositories;
  data.useIds('goal-1');
  await planning.createGoal({ title: 'Java Backend', priority: 'HIGH' });
  if (!withArea) return data;

  data.useIds('area-1', 'task-1');
  await planning.createArea({ goalId: 'goal-1', title: 'Spring' });
  await planning.createTask({
    title: 'Kafka consumer',
    areaId: 'area-1',
    estimatedMinutes: 90,
    scheduledStart: '2099-10-15T13:00:00.000Z',
    scheduledEnd: '2099-10-15T14:30:00.000Z',
  });
  await tracking.createManualSession({
    taskId: 'task-1',
    startedAt: '2026-09-20T10:00:00.000Z',
    durationMinutes: 45,
    resultNote: 'Consumer retry policy shipped',
  });
  return data;
}

/** Adds 155 more minutes over two sessions and three completed area tasks. */
async function addEvidence(data: TestLocalData) {
  const { planning, tracking } = data.repositories;
  await tracking.createManualSession({
    taskId: 'task-1',
    startedAt: '2026-09-18T10:00:00.000Z',
    durationMinutes: 60,
  });
  await tracking.createManualSession({
    taskId: 'task-1',
    startedAt: '2026-09-19T10:00:00.000Z',
    durationMinutes: 95,
  });
  for (const title of ['Topic design', 'Error handler', 'Retry tests']) {
    const task = await planning.createTask({ title, areaId: 'area-1' });
    await planning.updateTask(task.id, { status: 'COMPLETED' });
  }
}

describe('GoalsScreen', () => {
  it('changes the track colour from the edit form', async () => {
    const data = await seedGoal();
    const screen = await renderWithClient(<GoalsScreen />);
    await fireEvent.press(await screen.findByTestId('goal-goal-1'));
    await fireEvent.press(await screen.findByTestId('edit-goal-goal-1'));
    await fireEvent.press(await screen.findByTestId('track-color-violet'));
    await fireEvent.press(screen.getByTestId('save-goal-goal-1'));
    await waitFor(async () => expect((await data.repositories.planning.getGoal('goal-1'))?.color).toBe('violet'));
  });

  it('edits a seeded direction without replacing its linked areas or history', async () => {
    const data = await seedGoal();
    const screen = await renderWithClient(<GoalsScreen />);
    await fireEvent.press(await screen.findByTestId('goal-goal-1'));
    await fireEvent.press(await screen.findByTestId('edit-goal-goal-1'));
    await fireEvent.changeText(await screen.findByTestId('edit-goal-title-goal-1'), 'A new direction');
    await fireEvent.press(screen.getByTestId('save-goal-goal-1'));
    expect(await screen.findByText('A new direction')).toBeOnTheScreen();
    expect((await data.repositories.planning.listAreas('goal-1'))).toHaveLength(1);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
  });

  it('archives a goal with its habits after confirmation and restores both', async () => {
    const data = await seedGoal({ withArea: false });
    const { planning } = data.repositories;
    data.useIds('habit-1');
    await planning.createHabit({
      title: 'Spring Boot',
      goalId: 'goal-1',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      targetUnit: 'MINUTES',
    });
    const screen = await renderWithClient(<GoalsScreen />);

    await fireEvent.press(await screen.findByTestId('goal-goal-1'));
    await fireEvent.press(await screen.findByTestId('archive-goal-goal-1'));
    expect(await screen.findByText(/Its active habits \(1\) leave Today/)).toBeOnTheScreen();
    expect((await planning.getGoal('goal-1'))?.status).toBe('ACTIVE');

    await fireEvent.press(screen.getByTestId('archive-goal-confirm-button-goal-1'));
    expect(await screen.findByTestId('archived-goal-goal-1')).toBeOnTheScreen();
    expect((await planning.getGoal('goal-1'))?.status).toBe('ARCHIVED');
    expect((await planning.getHabit('habit-1'))?.active).toBe(false);

    await fireEvent.press(screen.getByTestId('restore-goal-goal-1'));
    await waitFor(async () => expect((await planning.getGoal('goal-1'))?.status).toBe('ACTIVE'));
    expect((await planning.getHabit('habit-1'))?.active).toBe(true);
  });

  it('opens the create-goal screen', async () => {
    await seedGoal();
    const { findByTestId } = await renderWithClient(<GoalsScreen />);

    fireEvent.press(await findByTestId('create-goal'));

    expect(mockPush).toHaveBeenCalledWith('/goals/new');
  });

  it('opens the skip screen from a task', async () => {
    await seedGoal();
    const { findByText, findByTestId } = await renderWithClient(<GoalsScreen />);

    fireEvent.press(await findByText('Java Backend'));
    const taskRow = await findByTestId('task-task-1');
    const skipLink = await findByTestId('skip-task-task-1');
    expect(taskRow).toHaveStyle({ minHeight: 48 });
    expect(skipLink).toHaveStyle({ minHeight: 48 });
    fireEvent.press(skipLink);

    expect(mockPush).toHaveBeenCalledWith('/goals/tasks/task-1/skip');
  });

  it('renders goals and expands the local hierarchy with recent results', async () => {
    await seedGoal();
    const { findByText, findByTestId } = await renderWithClient(<GoalsScreen />);

    expect(await findByText('Java Backend')).toBeOnTheScreen();
    fireEvent.press(await findByText('Java Backend'));
    // The legacy area task is listed directly under its track (migration 5).
    expect(await findByTestId('track-tasks-goal-1')).toBeOnTheScreen();
    expect(await findByTestId('task-task-1')).toBeOnTheScreen();
    expect(await findByText('Upcoming planned work')).toBeOnTheScreen();
    expect(await findByText(/Consumer retry policy shipped/)).toBeOnTheScreen();
  });

  it('shows the 3-month effort of a track, including work through legacy areas', async () => {
    const data = await seedGoal();
    await addEvidence(data);
    const { findByText, queryByText } = await renderWithClient(<GoalsScreen />);

    // 45 + 60 + 95 minutes over three sessions; three completed tasks.
    expect(await findByText('3h 20m')).toBeOnTheScreen();
    fireEvent.press(await findByText('Java Backend'));
    expect(queryByText('Spring')).toBeNull();
  });

  it('adds a task directly to the track', async () => {
    await seedGoal({ withArea: false });
    const { findByText, findByTestId } = await renderWithClient(<GoalsScreen />);

    fireEvent.press(await findByText('Java Backend'));
    fireEvent.press(await findByTestId('add-goal-task-goal-1'));

    expect(mockPush).toHaveBeenCalledWith('/tasks/new?goalId=goal-1');
  });

  it('toggles task completion locally', async () => {
    const data = await seedGoal();
    const { findByText, findByTestId } = await renderWithClient(<GoalsScreen />);

    fireEvent.press(await findByText('Java Backend'));
    fireEvent.press(await findByTestId('task-task-1'));

    await waitFor(() =>
      expect(data.repositories.planning.getTask('task-1')).resolves.toMatchObject({
        status: 'COMPLETED',
        completedAt: NOW,
      }),
    );
  });

  it('shows an empty state without goals', async () => {
    await setupTestLocalData({ now: NOW });

    const { findByText } = await renderWithClient(<GoalsScreen />);

    expect(await findByText('Name the direction you want to build.')).toBeOnTheScreen();
  });

  it('shows a track without legacy areas as one level, without placeholder copy', async () => {
    await seedGoal({ withArea: false });

    const { findByText, findByTestId, queryByText } = await renderWithClient(<GoalsScreen />);

    fireEvent.press(await findByText('Java Backend'));
    expect(await findByTestId('add-goal-habit-goal-1')).toBeOnTheScreen();
    // No empty area block and no invented "why this matters" text (spec §0.6).
    expect(queryByText('Last 3 months')).toBeNull();
    expect(queryByText('Why this matters')).toBeNull();
  });

  it('shows an error with retry when the local database fails', async () => {
    failLocalData();

    const { findByText } = await renderWithClient(<GoalsScreen />);

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });

  it('turns on a weekly streak norm from StreakPanel and shows the live streak details', async () => {
    const data = await seedGoal({ withArea: false });
    const task = await data.repositories.planning.createTask({ goalId: 'goal-1', title: 'Practice' });
    await data.repositories.tracking.createManualSession({
      taskId: task.id,
      startedAt: NOW,
      durationMinutes: 25,
    });

    const { findByText, findByTestId } = await renderWithClient(<GoalsScreen />);

    fireEvent.press(await findByText('Java Backend'));
    expect(await findByText('Streak is off')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('goal-streak-goal-1-enable'));
    fireEvent.press(await findByTestId('weekly-norm-3'));
    fireEvent.press(await findByTestId('save-goal-goal-1'));

    expect(await findByTestId('goal-streak-goal-1-days')).toHaveTextContent('1');
    expect(await findByTestId('goal-streak-goal-1-norm-value')).toHaveTextContent(/1 of 3/);
  });
});
