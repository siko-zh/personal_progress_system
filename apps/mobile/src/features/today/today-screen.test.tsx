import { act, fireEvent, waitFor, within } from '@testing-library/react-native';

import {
  failLocalData,
  holdLocalData,
  restoreLocalData,
  setupTestLocalData,
} from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { loadTodayDashboard } from './today-read-model';
import { TodayScreen } from './today-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const NOW = '2026-09-22T09:30:00.000Z';

type Seed = { habit?: boolean; scheduledTask?: boolean; habitTitle?: string; goalTitle?: string };

async function seedToday(seed: Seed = {}): Promise<TestLocalData> {
  const data = await setupTestLocalData({ now: NOW });
  const { planning } = data.repositories;
  data.useIds('goal-1');
  await planning.createGoal({ title: seed.goalTitle ?? 'Junior Java Backend Developer' });
  if (seed.habit !== false) {
    data.useIds('habit-1');
    await planning.createHabit({
      title: seed.habitTitle ?? 'Study Spring Boot',
      goalId: 'goal-1',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
    });
  }
  if (seed.scheduledTask !== false) {
    data.useIds('task-1');
    await planning.createTask({
      title: 'Kafka consumer',
      estimatedMinutes: 90,
      minimumMinutes: 20,
      scheduledStart: '2026-09-22T10:00:00.000Z',
      scheduledEnd: '2026-09-22T11:30:00.000Z',
      priority: 'HIGH',
    });
  }
  return data;
}

describe('TodayScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
  });

  it('renders local momentum, the current action, goal contribution and habits', async () => {
    const data = await seedToday();
    await data.repositories.tracking.createManualSession({
      habitId: 'habit-1',
      startedAt: '2026-09-21T10:00:00.000Z',
      durationMinutes: 150,
    });

    const { findByText, findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    // Yesterday was active, today not yet: consistency 15 × 1/7 → 2, week change +2.
    expect(await findByTestId('momentum-score')).toHaveTextContent('2');
    expect(await findByText('+2 this week')).toBeOnTheScreen();
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByTestId('current-action')).toBeOnTheScreen();
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
    // Everything else is a quiet row under one heading; capacity waits for a baseline.
    expect(await findByTestId('today-secondary-actions')).toBeOnTheScreen();
    expect(await findByTestId('planning-needs-availability')).toBeOnTheScreen();
    expect(await findByTestId('planning-set-availability')).toBeOnTheScreen();
    expect(await findByTestId('log-work')).toBeOnTheScreen();
    // The week schedule lives in "+" and Profile, not on Today.
    expect(queryByTestId('planning-add-commitment')).toBeNull();
    expect(queryByTestId('plan-my-day')).toBeNull();
    expect(queryByTestId('today-capacity')).toBeNull();

    // Momentum is one line on top; tapping it shows what it is made of.
    expect(queryByTestId('momentum-breakdown')).toBeNull();
    await act(async () => fireEvent.press(await findByTestId('today-momentum')));
    expect(await findByTestId('momentum-breakdown')).toBeOnTheScreen();
  });

  it('tags a task and a habit of the same track alike, even when the track is not active', async () => {
    const data = await setupTestLocalData({ now: NOW });
    const { planning } = data.repositories;
    data.useIds('goal-1', 'habit-1', 'task-1', 'task-2');
    await planning.createGoal({ title: 'Diploma', color: 'violet' });
    await planning.createHabit({ title: 'Write', goalId: 'goal-1', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await planning.createTask({ title: 'Outline', goalId: 'goal-1' });
    await planning.createTask({ title: 'Loose task' });
    await planning.updateGoal('goal-1', { status: 'COMPLETED' });

    const dashboard = await loadTodayDashboard(data);
    expect(dashboard.todayHabits[0]).toMatchObject({ goalTitle: 'Diploma', goalColor: 'violet' });
    expect(dashboard.activeGoals).toEqual([]);
    expect(dashboard.tracks).toEqual({ 'goal-1': { title: 'Diploma', color: 'violet' } });

    const { findByTestId, findAllByText } = await renderWithClient(<TodayScreen />);
    // The habit and the task of the track both carry its tag.
    expect(await findAllByText('Diploma')).toHaveLength(2);
    expect(within(await findByTestId('habit-habit-1')).getByText('Diploma')).toBeOnTheScreen();
  });

  it('plans the day from a secondary row once free time is known', async () => {
    const data = await seedToday({ scheduledTask: false });
    await data.repositories.planning.createAvailabilityRule({
      dayOfWeek: 2,
      startTime: '13:00',
      endTime: '18:00',
      kind: 'AVAILABLE',
    });

    const { findByTestId, queryByTestId, queryByText } = await renderWithClient(<TodayScreen />);

    expect(queryByTestId('planning-needs-availability')).toBeNull();
    // Free windows and the schedule row are Calendar's, not Today's.
    expect(queryByTestId('planning-availability')).toBeNull();
    expect(queryByText(/available$/)).toBeNull();
    await act(async () => {
      fireEvent.press(await findByTestId('plan-my-day'));
    });
    expect(await findByTestId('proposal-apply')).toBeOnTheScreen();
  });

  it('localizes actions and momentum but never user-authored titles', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    await seedToday({ habitTitle: 'Today', goalTitle: 'Progress' });

    const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Темп')).toBeOnTheScreen();
    expect(await findByText('Сейчас')).toBeOnTheScreen();
    expect(await findByText('Today')).toBeOnTheScreen();
    expect(await findByText('Progress')).toBeOnTheScreen();
    expect(await findByText('0 / 60 мин')).toBeOnTheScreen();
    expect(await findByTestId('open-profile')).toHaveProp('accessibilityLabel', 'Профиль');
  });

  it('shows start-your-system on a fresh workspace', async () => {
    await setupTestLocalData({ now: NOW });

    const { findByTestId, findByText } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('empty-create-goal')).toBeOnTheScreen();
    expect(await findByTestId('empty-add-habit')).toBeOnTheScreen();
    expect(await findByText(/Build what you want to become/)).toBeOnTheScreen();
    expect(await findByText('Ready to move')).toBeOnTheScreen();
  });

  it('guides an existing goal without actions to its first habit instead of a new goal', async () => {
    await seedToday({ habit: false, scheduledTask: false, goalTitle: 'Become a backend developer' });

    const { findByTestId, findByText, queryByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('“Become a backend developer” is waiting for its first step.')).toBeOnTheScreen();
    expect(queryByTestId('empty-create-goal')).toBeNull();
    fireEvent.press(await findByTestId('empty-goal-add-habit'));
    expect(mockPush).toHaveBeenCalledWith('/habits/new?goalId=goal-1');
  });

  it('greets the person by the name given in onboarding', async () => {
    const data = await seedToday();
    await data.repositories.workspace.update({ profile: { displayName: 'Алекс' } });

    const { findByText } = await renderWithClient(<TodayScreen />);

    // 09:30 UTC — morning in the test device timezone.
    expect(await findByText(/, Алекс$/)).toBeOnTheScreen();
  });

  it('opens the track from the current action', async () => {
    await seedToday({ scheduledTask: false });

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    fireEvent.press(await findByTestId('today-now-habit-contribution'));
    expect(mockPush).toHaveBeenCalledWith('/goals?goalId=goal-1');
  });

  it('shows an error with retry when the local database fails', async () => {
    await seedToday();
    failLocalData();

    const { findByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
    restoreLocalData();
    fireEvent.press(await findByText('Try again'));
    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
  });

  it('starts a habit session from the current action', async () => {
    const data = await seedToday({ scheduledTask: false });

    const { findByTestId, findByText } = await renderWithClient(<TodayScreen />);

    fireEvent.press(await findByTestId('current-action'));
    expect(await findByTestId('session-goal-block')).toBeOnTheScreen();
    expect(await findByText('Finish & record result')).toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledWith('/session');
    const active = await data.repositories.tracking.getActiveSession();
    expect(active).toMatchObject({
      habitId: 'habit-1',
      goalId: 'goal-1',
      plannedMinutes: 60,
      trackingMethod: 'TIMER',
    });
  });

  it('quick-starts focus for the current scheduled task', async () => {
    const data = await seedToday();

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    fireEvent.press(await findByTestId('current-action'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      taskId: 'task-1',
      taskTitle: 'Kafka consumer',
      plannedMinutes: 90,
    });
  });

  it('opens the finish screen with contribution context on stop', async () => {
    const data = await seedToday();
    const session = await data.repositories.tracking.startSession({ habitId: 'habit-1' });
    // The card ticks with the device clock: 12 min 5 s after the 09:30 start.
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-09-22T09:42:05.000Z'));

    try {
      const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);

      expect(await findByTestId('session-goal-block')).toHaveTextContent(/Recording effort · 00:12:05/);
      fireEvent.press(await findByText('Finish & record result'));
    } finally {
      now.mockRestore();
    }

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining(`/complete?sessionId=${session.id}`),
    );
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('habitTitle=Study+Spring+Boot'));
  });

  it('records Done by itself once logged minutes reach the target', async () => {
    const data = await seedToday({ scheduledTask: false });
    await data.repositories.tracking.createManualSession({
      habitId: 'habit-1',
      startedAt: '2026-09-22T08:00:00.000Z',
      durationMinutes: 62,
    });

    const { findByText, queryByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('62 / 60 min')).toBeOnTheScreen();
    expect(await findByText('Done today')).toBeOnTheScreen();
    expect(queryByTestId('habit-done-habit-1')).toBeNull();
    expect(await data.repositories.tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ localDate: '2026-09-22', status: 'DONE', value: 62 }),
    ]);
  });

  it('lets work done after a skip replace it with the minimum', async () => {
    const data = await seedToday({ scheduledTask: false });
    const { tracking } = data.repositories;
    await tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'SKIPPED',
      skipReason: 'TIRED',
    });
    await tracking.createManualSession({
      habitId: 'habit-1',
      startedAt: '2026-09-22T08:00:00.000Z',
      durationMinutes: 31,
    });

    const { findByText, queryByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText('31 / 60 min')).toBeOnTheScreen();
    expect(await findByText('Minimum kept the pace')).toBeOnTheScreen();
    expect(queryByText(/history intact/)).toBeNull();
    expect(await tracking.listHabitEntries('habit-1')).toEqual([
      expect.objectContaining({ status: 'MINIMUM', value: 31, skipReason: null }),
    ]);
  });

  it('undoes a skip from the habit row without touching recorded work', async () => {
    const data = await seedToday({ scheduledTask: false });
    const { tracking } = data.repositories;
    await tracking.createManualSession({
      habitId: 'habit-1',
      startedAt: '2026-09-22T08:00:00.000Z',
      durationMinutes: 10,
    });
    await tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'SKIPPED',
      skipReason: 'NO_TIME',
    });

    const { findByTestId, findByText, queryByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText(/history intact/)).toBeOnTheScreen();
    // A skip reads as a status, not as a dash for a missing value.
    expect(queryByText('–')).toBeNull();
    const undo = await findByTestId('habit-undo-skip-habit-1');
    await act(async () => fireEvent.press(undo));

    await waitFor(async () =>
      expect(await tracking.listHabitEntries('habit-1')).toEqual([]),
    );
    expect(await findByTestId('current-action')).toBeOnTheScreen();
    expect(await tracking.listSessions()).toHaveLength(1);
  });

  it('says nothing else is planned once every habit is settled', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const data = await seedToday({ scheduledTask: false });
    await data.repositories.tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'SKIPPED',
      skipReason: 'OTHER',
    });

    const { findByText, queryByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText('На сегодня дел больше нет.')).toBeOnTheScreen();
    expect(queryByText('На сегодня всё сделано.')).toBeNull();
  });

  it('shows habits only on the days their frequency asks for', async () => {
    // NOW is Tuesday 22 September.
    const data = await seedToday({ scheduledTask: false });
    const { planning, tracking } = data.repositories;
    data.useIds('habit-pinned', 'habit-weekly');
    await planning.createHabit({
      title: 'Gym',
      measurementType: 'BOOLEAN',
      frequencyType: 'TIMES_PER_WEEK',
      frequencyConfig: JSON.stringify({ times: 2, days: [1, 4] }),
    });
    await planning.createHabit({
      title: 'Weekly review',
      measurementType: 'BOOLEAN',
      frequencyType: 'TIMES_PER_WEEK',
      frequencyConfig: JSON.stringify({ times: 1 }),
    });
    await tracking.upsertHabitEntry({ habitId: 'habit-weekly', localDate: '2026-09-21', status: 'DONE' });

    const { findByText, queryByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(queryByText('Gym')).toBeNull();
    expect(queryByText('Weekly review')).toBeNull();
  });

  it('marks a count habit without a timer and counts it in times', async () => {
    const data = await seedToday({ habit: false, scheduledTask: false });
    data.useIds('habit-count');
    await data.repositories.planning.createHabit({
      title: 'LeetCode',
      measurementType: 'COUNT',
      frequencyType: 'DAILY',
      normalTarget: 2,
      minimumTarget: 1,
      targetUnit: 'TIMES',
    });

    const { findByTestId, findByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText('0 / 2 times')).toBeOnTheScreen();
    const done = await findByTestId('habit-done-habit-count');
    await act(async () => fireEvent.press(done));

    expect(await findByText('2 / 2 times')).toBeOnTheScreen();
    expect(await data.repositories.tracking.listHabitEntries('habit-count')).toEqual([
      expect.objectContaining({ status: 'DONE', value: 2 }),
    ]);
  });

  it('lists multiple habits with states and keeps anytime tasks quiet', async () => {
    const data = await seedToday({ scheduledTask: false });
    const { planning, tracking } = data.repositories;
    for (const [id, title] of [
      ['habit-2', 'LeetCode drills'],
      ['habit-3', 'English listening'],
    ]) {
      data.useIds(id);
      await planning.createHabit({
        title,
        measurementType: 'COUNT',
        frequencyType: 'DAILY',
        normalTarget: 2,
        targetUnit: 'TASKS',
      });
    }
    await tracking.upsertHabitEntry({
      habitId: 'habit-2',
      localDate: '2026-09-22',
      status: 'DONE',
      value: 2,
    });
    await tracking.upsertHabitEntry({
      habitId: 'habit-3',
      localDate: '2026-09-22',
      status: 'SKIPPED',
      skipReason: 'TIRED',
    });
    await planning.createTask({ title: 'Review PR comments', estimatedMinutes: 30 });

    const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('LeetCode drills')).toBeOnTheScreen();
    expect(await findByText('Done today')).toBeOnTheScreen();
    expect(await findByText('English listening')).toBeOnTheScreen();
    expect(await findByText(/history intact/)).toBeOnTheScreen();
    expect(await findByText('Review PR comments')).toBeOnTheScreen();
    expect(await findByText('Find time')).toBeOnTheScreen();
    expect(await findByTestId('current-action')).toBeOnTheScreen();
  });

  it('prioritizes Now, then Next, needs-time work and completed tasks', async () => {
    const data = await seedToday();
    const { planning } = data.repositories;
    data.useIds('task-next', 'task-unscheduled', 'task-done');
    await planning.createTask({
      title: 'Review Spring Security',
      scheduledStart: '2026-09-22T12:00:00.000Z',
      scheduledEnd: '2026-09-22T12:45:00.000Z',
    });
    await planning.createTask({ title: 'Write project notes' });
    await planning.createTask({ title: 'Set up repository' });
    await planning.updateTask('task-done', { status: 'COMPLETED' });

    const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Now')).toBeOnTheScreen();
    expect(await findByTestId('today-next')).toHaveTextContent(/Review Spring Security/);
    expect(await findByTestId('needs-time')).toBeOnTheScreen();
    expect(await findByText('Write project notes')).toBeOnTheScreen();
    expect(await findByTestId('completed-task-task-done')).toBeOnTheScreen();

    fireEvent.press(await findByTestId('find-time-task-unscheduled'));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/planner/schedule',
        params: expect.objectContaining({ taskId: 'task-unscheduled', date: '2026-09-22' }),
      }),
    );
  });

  it('moves a missed action to the free time left today in one tap', async () => {
    const data = await seedToday({ scheduledTask: false });
    const { planning } = data.repositories;
    for (const dayOfWeek of [2, 3]) {
      await planning.createAvailabilityRule({ dayOfWeek, startTime: '09:00', endTime: '18:00', kind: 'AVAILABLE' });
    }
    data.useIds('task-missed');
    await planning.createTask({
      title: 'Write report',
      estimatedMinutes: 30,
      minimumMinutes: 10,
      scheduledStart: '2026-09-22T08:00:00.000Z',
      scheduledEnd: '2026-09-22T08:30:00.000Z',
    });

    const { findByTestId, findByText, queryByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('missed-task-missed')).toHaveTextContent(/Write report/);
    expect(await findByText('Planned for 08:00–08:30')).toBeOnTheScreen();
    // Not offered as Now: the habit stays the one primary action.
    expect(await findByTestId('today-now-habit')).toBeOnTheScreen();
    expect(await findByTestId('missed-tomorrow-task-missed')).toHaveTextContent('Tomorrow · 09:00');
    const later = await findByTestId('missed-later-task-missed');
    expect(later).toHaveTextContent('Later today · 09:30');

    await act(async () => fireEvent.press(later));

    await waitFor(async () =>
      expect(await planning.getTask('task-missed')).toMatchObject({
        scheduledStart: '2026-09-22T09:30:00.000Z',
        scheduledEnd: '2026-09-22T10:00:00.000Z',
        scheduleSource: 'MANUAL',
        status: 'TODO',
      }),
    );
    await waitFor(() => expect(queryByTestId('today-missed')).toBeNull());
    // Back in the plan: the moved action is now the next thing to do.
    await waitFor(() => expect(queryByTestId('today-now-habit')).toBeNull());
    expect(await findByText('Write report')).toBeOnTheScreen();
  });

  it('offers the minimum and a skip for an action missed yesterday', async () => {
    const data = await seedToday({ habit: false, scheduledTask: false });
    data.useIds('task-missed');
    await data.repositories.planning.createTask({
      title: 'Mock interview',
      minimumMinutes: 15,
      scheduledStart: '2026-09-21T16:00:00.000Z',
      scheduledEnd: '2026-09-21T17:00:00.000Z',
    });

    const { findByTestId, findByText, queryByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Yesterday · 16:00–17:00')).toBeOnTheScreen();
    // No free time is set, so there is nowhere to move it to.
    expect(queryByTestId('missed-later-task-missed')).toBeNull();
    expect(queryByTestId('missed-tomorrow-task-missed')).toBeNull();
    expect(queryByTestId('today-empty-goal')).toBeNull();

    await act(async () => fireEvent.press(await findByTestId('missed-skip-task-missed')));
    expect(mockPush).toHaveBeenCalledWith('/tasks/task-missed/skip');

    const minimum = await findByTestId('missed-minimum-task-missed');
    expect(minimum).toHaveTextContent('Do the minimum · 15 min');
    await act(async () => fireEvent.press(minimum));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      taskId: 'task-missed',
      plannedMinutes: 15,
    });
  });

  it('leads with the first recovery step at its minimum after a break', async () => {
    const data = await seedToday();
    for (const day of ['2026-09-10', '2026-09-11', '2026-09-12']) {
      await data.repositories.tracking.createManualSession({
        habitId: 'habit-1',
        startedAt: `${day}T10:00:00.000Z`,
        durationMinutes: 20,
      });
    }

    const { findByTestId, getAllByText, queryByTestId } = await renderWithClient(<TodayScreen />);

    const now = await findByTestId('today-now-habit');
    expect(now).toHaveTextContent(/Recovery.*Study Spring Boot.*20m minimum · Your history stays intact\./);
    // The scheduled task waits under Next; the habit is not listed twice.
    expect(await findByTestId('today-next')).toHaveTextContent(/Kafka consumer/);
    expect(getAllByText('Study Spring Boot')).toHaveLength(1);
    expect(queryByTestId('recovery-card')).toBeNull();

    await act(async () => fireEvent.press(await findByTestId('current-action')));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      habitId: 'habit-1',
      plannedMinutes: 20,
    });
  });

  it('shows a skeleton while the local database opens', async () => {
    holdLocalData();

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('loading-skeleton')).toBeOnTheScreen();
  });
});
