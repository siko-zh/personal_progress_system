import { useMotionReduced } from '@/components/design/motion-preference';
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
  useIsFocused: () => true,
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

    const { findByText, findByTestId, queryByTestId, queryByText } = await renderWithClient(<TodayScreen />);

    // Yesterday was active, today not yet: consistency 15 × 1/7 → 2, week change +2.
    expect(await findByTestId('momentum-score')).toHaveTextContent('2');
    expect(await findByText('+2 this week')).toBeOnTheScreen();
    expect(await findByText('· 1 of 7 active days')).toBeOnTheScreen();
    expect(queryByText(/streak/i)).toBeNull();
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
    // Without free time there is no plan button at all; the way to set it is right above.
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

  it('shows the by-track breakdown only when tracked blocks are planned today', async () => {
    const data = await setupTestLocalData({ now: NOW });
    data.useIds('goal-1', 'task-1', 'task-2');
    await data.repositories.planning.createGoal({ title: 'Diploma', color: 'violet' });
    await data.repositories.planning.createTask({
      title: 'Outline',
      goalId: 'goal-1',
      scheduledStart: '2026-09-22T10:00:00.000Z',
      scheduledEnd: '2026-09-22T11:00:00.000Z',
    });
    await data.repositories.planning.createTask({
      title: 'Loose',
      scheduledStart: '2026-09-22T12:00:00.000Z',
      scheduledEnd: '2026-09-22T13:00:00.000Z',
    });
    const first = await renderWithClient(<TodayScreen />);
    expect(await first.findByTestId('today-track-breakdown')).toBeOnTheScreen();
    first.unmount();

    const empty = await setupTestLocalData({ now: NOW });
    empty.useIds('task-1');
    await empty.repositories.planning.createTask({
      title: 'Loose',
      scheduledStart: '2026-09-22T12:00:00.000Z',
      scheduledEnd: '2026-09-22T13:00:00.000Z',
    });
    const second = await renderWithClient(<TodayScreen />);
    expect(await second.findByText('Loose')).toBeOnTheScreen();
    expect(second.queryByTestId('today-track-breakdown')).toBeNull();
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
    // The button appears once the day's planning data is in.
    await act(async () => {
      fireEvent.press(await findByTestId('plan-my-day'));
    });
    expect(await findByTestId('proposal-apply')).toBeOnTheScreen();
  });

  it('localizes actions and momentum but never user-authored titles', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    await seedToday({ habitTitle: 'Today', goalTitle: 'Progress' });

    const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Готовы двигаться')).toBeOnTheScreen();
    // The 10:00 task starts in 30 minutes, so it is the next step.
    expect(await findByText('Через 30 мин')).toBeOnTheScreen();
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

    const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    // Done without a block: no tile, a settled row in the plan at the time it was logged.
    const row = await findByTestId('plan-row-habit:habit-1');
    expect(row).toHaveTextContent(/08:00/);
    expect(row).toHaveTextContent(/Study Spring Boot · 1h 2m/);
    expect(row).toHaveProp('accessibilityLabel', expect.stringContaining('Done'));
    expect(queryByTestId('habit-habit-1')).toBeNull();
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

    const { findByTestId, queryByText } = await renderWithClient(<TodayScreen />);

    const row = await findByTestId('plan-row-habit:habit-1');
    expect(row).toHaveTextContent(/Study Spring Boot · 31m/);
    expect(row).toHaveProp('accessibilityLabel', expect.stringContaining('Minimum kept'));
    expect(queryByText('Skipped')).toBeNull();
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

    expect(await findByText('Skipped')).toBeOnTheScreen();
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

    // Marked without a slot: the work moves into the plan as a settled row.
    expect(await findByTestId('plan-row-habit:habit-count')).toHaveTextContent(/LeetCode/);
    expect(await data.repositories.tracking.listHabitEntries('habit-count')).toEqual([
      expect.objectContaining({ status: 'DONE', value: 2 }),
    ]);
  });

  it('celebrates the row of a habit marked here, not one that was already done', async () => {
    jest.mocked(useMotionReduced).mockReturnValue(false);
    const data = await seedToday({ habit: false, scheduledTask: false });
    for (const [id, title] of [['habit-old', 'Stretch'], ['habit-new', 'Read']]) {
      data.useIds(id);
      await data.repositories.planning.createHabit({ title, measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    }
    await data.repositories.tracking.upsertHabitEntry({ habitId: 'habit-old', localDate: '2026-09-22', status: 'DONE' });

    const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
    const hidden = { includeHiddenElements: true };
    await findByTestId('plan-row-habit:habit-old');
    expect(queryByTestId('plan-row-habit:habit-old-burst', hidden)).toBeNull();

    await act(async () => fireEvent.press(await findByTestId('habit-done-habit-new')));

    expect(await findByTestId('plan-row-habit:habit-new-burst', hidden)).toBeTruthy();
    expect(queryByTestId('plan-row-habit:habit-old-burst', hidden)).toBeNull();
    jest.mocked(useMotionReduced).mockReturnValue(true);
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

    const { findByText, findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    // The open and the skipped habit are tiles; the done one is a settled row in the plan.
    expect(await findByTestId('habit-habit-1')).toHaveTextContent(/Study Spring Boot/);
    expect(await findByTestId('plan-row-habit:habit-2')).toHaveTextContent(/LeetCode drills/);
    expect(queryByTestId('habit-habit-2')).toBeNull();
    expect(await findByTestId('habit-habit-3')).toHaveTextContent(/English listening/);
    expect(await findByText('Skipped')).toBeOnTheScreen();
    expect(await findByText('Review PR comments')).toBeOnTheScreen();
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

    // 09:30: the Kafka task (10:00) is next; the later task is a plan row, not a card.
    expect(await findByText('In 30m')).toBeOnTheScreen();
    expect(await findByText('0 of 2 completed')).toBeOnTheScreen();
    expect(await findByTestId('today-now-task')).toHaveTextContent(/Kafka consumer/);
    expect(await findByTestId('plan-row-task-next')).toHaveTextContent(/Review Spring Security/);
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

    expect(await findByTestId('today-missed')).toHaveTextContent(/^Missed today: Write report/);
    await act(async () => fireEvent.press(await findByTestId('missed-toggle')));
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

    expect(await findByTestId('today-missed')).toHaveTextContent(/^Missed yesterday: Mock interview/);
    await act(async () => fireEvent.press(await findByTestId('missed-toggle')));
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
    expect(now).toHaveTextContent(/Recovery.*Study Spring Boot.*Your history stays intact\..*Do the minimum · 20 min/);
    // The scheduled task waits in the plan; the habit is not listed twice.
    expect(await findByTestId('plan-row-task-1')).toHaveTextContent(/Kafka consumer/);
    expect(getAllByText('Study Spring Boot')).toHaveLength(1);
    expect(queryByTestId('recovery-card')).toBeNull();

    await act(async () => fireEvent.press(await findByTestId('current-action')));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      habitId: 'habit-1',
      plannedMinutes: 20,
    });
  });

  it('makes the block the clock is in the Now card, until its end', async () => {
    const data = await seedToday({ habit: false, scheduledTask: false });
    data.useIds('task-now');
    await data.repositories.planning.createTask({
      title: 'Write report',
      goalId: 'goal-1',
      scheduledStart: '2026-09-22T09:00:00.000Z',
      scheduledEnd: '2026-09-22T10:00:00.000Z',
    });

    const { findByTestId, findByText } = await renderWithClient(<TodayScreen />);

    const now = await findByTestId('today-now-task');
    expect(now).toHaveTextContent(/Now · until 10:00.*Write report/);
    expect(await findByText('0 of 1 completed')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('current-action'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
  });

  it('does not keep a morning task as Now in the evening', async () => {
    const data = await setupTestLocalData({ now: '2026-09-22T20:00:00.000Z' });
    const { planning } = data.repositories;
    data.useIds('habit-1', 'task-am', 'task-pm');
    await planning.createHabit({ title: 'Read', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await planning.createTask({
      title: 'Morning run',
      scheduledStart: '2026-09-22T07:00:00.000Z',
      scheduledEnd: '2026-09-22T08:00:00.000Z',
    });
    await planning.updateTask('task-am', { status: 'COMPLETED' });
    await planning.createTask({
      title: 'Lunch call',
      scheduledStart: '2026-09-22T12:00:00.000Z',
      scheduledEnd: '2026-09-22T13:00:00.000Z',
    });

    const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    // Nothing in the plan is current or ahead: the open habit takes the card.
    expect(await findByTestId('today-now-habit')).toHaveTextContent(/Read/);
    expect(queryByTestId('today-now-task')).toBeNull();
    expect(await findByTestId('plan-row-task-am')).toBeOnTheScreen();
  });

  it('shows a habit block with its amount and a kept minimum as settled', async () => {
    const data = await seedToday({ scheduledTask: false });
    data.useIds('task-habit');
    await data.repositories.planning.createTask({
      title: 'Study Spring Boot',
      habitId: 'habit-1',
      goalId: 'goal-1',
      estimatedMinutes: 60,
      scheduledStart: '2026-09-22T18:00:00.000Z',
      scheduledEnd: '2026-09-22T19:00:00.000Z',
    });
    await data.repositories.tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'MINIMUM',
      value: 20,
    });

    const { findByTestId, findByText } = await renderWithClient(<TodayScreen />);

    const row = await findByTestId('plan-row-task-habit');
    expect(row).toHaveTextContent(/Study Spring Boot · minimum 20m/);
    expect(row).toHaveProp('accessibilityLabel', expect.stringContaining('Minimum kept'));
    expect(await findByText('1 of 1 completed')).toBeOnTheScreen();
  });

  it('folds several missed actions into one count and reveals the options', async () => {
    const data = await seedToday({ habit: false, scheduledTask: false });
    data.useIds('task-a', 'task-b');
    for (const title of ['Mock interview', 'Read chapter']) {
      await data.repositories.planning.createTask({
        title,
        scheduledStart: '2026-09-21T16:00:00.000Z',
        scheduledEnd: '2026-09-21T17:00:00.000Z',
      });
    }

    const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('today-missed')).toHaveTextContent(/^Missed this week: 2/);
    expect(queryByTestId('missed-skip-task-a')).toBeNull();
    await act(async () => fireEvent.press(await findByTestId('missed-toggle')));
    expect(await findByTestId('missed-skip-task-a')).toBeOnTheScreen();
    expect(await findByTestId('missed-skip-task-b')).toBeOnTheScreen();
  });

  it('shows a running session as the card with Open focus', async () => {
    const data = await seedToday();
    await data.repositories.tracking.startSession({ habitId: 'habit-1' });

    const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('open-session-timer')).toHaveTextContent(/Open focus/);
    expect(await findByTestId('stop-session')).toBeOnTheScreen();
    // The plan's own Now card steps aside while a session runs.
    expect(queryByTestId('today-now-task')).toBeNull();
  });

  it('moves Now to Next to missed as the clock ticks, without a reload', async () => {
    jest.useFakeTimers({
      now: new Date(NOW),
      doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'performance', 'hrtime'],
    });
    try {
      const data = await seedToday({ habit: false });
      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

      // 09:30: the 10:00 task is next.
      expect(await findByTestId('today-now-task')).toHaveTextContent(/In 30m.*Kafka consumer/);

      data.advanceMinutes(40);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(40 * 60_000);
      });
      // 10:10: it is running now.
      await waitFor(() => expect(queryByTestId('today-now-task')).toHaveTextContent(/Now · until 11:30/));

      data.advanceMinutes(100);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100 * 60_000);
      });
      // 11:50: its time passed with no work recorded.
      await waitFor(() => expect(queryByTestId('today-missed')).toHaveTextContent(/^Missed today: Kafka consumer/));
      expect(queryByTestId('today-now-task')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows the running session in the plan grid in place of its block, and routes other rows to it', async () => {
    const data = await seedToday({ scheduledTask: false });
    data.useIds('task-habit', 'task-other');
    const { planning, tracking } = data.repositories;
    await planning.createTask({
      title: 'Study Spring Boot',
      habitId: 'habit-1',
      goalId: 'goal-1',
      scheduledStart: '2026-09-22T09:00:00.000Z',
      scheduledEnd: '2026-09-22T10:00:00.000Z',
    });
    await planning.createTask({
      title: 'Evening read',
      scheduledStart: '2026-09-22T18:00:00.000Z',
      scheduledEnd: '2026-09-22T19:00:00.000Z',
    });
    const session = await tracking.startSession({ habitId: 'habit-1' });

    const { findByTestId, queryAllByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

    const grid = await findByTestId('today-plan-grid');
    expect(within(grid).getByTestId('session-goal-block')).toBeOnTheScreen();
    expect(within(grid).getByTestId('open-session-timer')).toHaveTextContent(/Open focus/);
    // One card for the session, not a second one above the plan; the block is not a row as well.
    expect(queryAllByTestId('session-goal-block')).toHaveLength(1);
    expect(queryByTestId('plan-row-task-habit')).toBeNull();

    const row = await findByTestId('plan-row-task-other');
    expect(row).toHaveProp('accessibilityHint', 'Opens the running focus');
    await act(async () => fireEvent.press(row));
    expect(mockPush).toHaveBeenCalledWith('/session');
    expect((await tracking.listSessions()).map((item) => item.id)).toEqual([session.id]);
  });

  it('leads any start back to the running session instead of starting another', async () => {
    const data = await seedToday({ scheduledTask: false });
    data.useIds('habit-2');
    await data.repositories.planning.createHabit({
      title: 'Read',
      goalId: 'goal-1',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 30,
      minimumTarget: 10,
      targetUnit: 'MINUTES',
    });
    const { tracking } = data.repositories;
    const session = await tracking.startSession({ habitId: 'habit-1' });

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    const tile = await findByTestId('habit-habit-2');
    await act(async () => fireEvent(tile, 'longPress'));
    await act(async () => fireEvent.press(await findByTestId('habit-start-habit-2')));
    expect(mockPush).toHaveBeenCalledWith('/session');
    expect((await tracking.listSessions()).map((item) => item.id)).toEqual([session.id]);
  });

  it('keeps the standalone session card when no block of the plan matches', async () => {
    const data = await seedToday();
    await data.repositories.tracking.startSession({ habitId: 'habit-1' });

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    const card = await findByTestId('session-goal-block');
    expect(within(await findByTestId('today-plan-grid')).queryByTestId('session-goal-block')).toBeNull();
    expect(card).toBeOnTheScreen();
  });

  it('does not offer a habit as Now when it already has a block in the plan or the missed banner', async () => {
    const data = await setupTestLocalData({ now: '2026-09-22T20:00:00.000Z' });
    const { planning } = data.repositories;
    data.useIds('habit-read', 'habit-write', 'task-read');
    await planning.createHabit({ title: 'Read', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await planning.createHabit({ title: 'Write', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await planning.createTask({
      title: 'Read',
      habitId: 'habit-read',
      scheduledStart: '2026-09-22T07:00:00.000Z',
      scheduledEnd: '2026-09-22T08:00:00.000Z',
    });

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('today-missed')).toHaveTextContent(/Missed today: Read/);
    expect(await findByTestId('today-now-habit')).toHaveTextContent(/Write/);
    expect(await findByTestId('today-now-habit')).not.toHaveTextContent(/Read/);
  });

  it('keeps a task under way that was planned for another day with the work without a time', async () => {
    const data = await seedToday({ habit: false, scheduledTask: false });
    data.useIds('task-old');
    await data.repositories.planning.createTask({
      title: 'Carry-over task',
      scheduledStart: '2026-09-20T10:00:00.000Z',
      scheduledEnd: '2026-09-20T11:00:00.000Z',
    });
    await data.repositories.planning.updateTask('task-old', { status: 'IN_PROGRESS' });

    const { findByTestId, findByText } = await renderWithClient(<TodayScreen />);

    expect(await findByText('Carry-over task')).toBeOnTheScreen();
    expect(await findByTestId('current-action')).toBeOnTheScreen();
  });

  it('gives a habit block minutes only for time habits', async () => {
    const data = await seedToday({ habit: false, scheduledTask: false });
    data.useIds('habit-time', 'habit-count', 'task-time', 'task-count');
    const { planning } = data.repositories;
    await planning.createHabit({
      title: 'Study',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      minimumTarget: 20,
      targetUnit: 'MINUTES',
    });
    await planning.createHabit({
      title: 'LeetCode',
      measurementType: 'COUNT',
      frequencyType: 'DAILY',
      normalTarget: 2,
      minimumTarget: 1,
      targetUnit: 'TIMES',
    });
    for (const [title, habitId, hour] of [['Study', 'habit-time', 14], ['LeetCode', 'habit-count', 16]] as const) {
      await planning.createTask({
        title,
        habitId,
        scheduledStart: `2026-09-22T${hour}:00:00.000Z`,
        scheduledEnd: `2026-09-22T${hour}:30:00.000Z`,
      });
    }

    const dashboard = await loadTodayDashboard(data);

    expect(dashboard.plan.map((item) => [item.title, item.minimumMinutes])).toEqual([
      ['Study', 20],
      ['LeetCode', null],
    ]);
  });

  describe('habits without a time', () => {
    async function seedHabits(titles: string[], extra: (data: TestLocalData) => Promise<void> = async () => {}) {
      const data = await setupTestLocalData({ now: NOW });
      const { planning } = data.repositories;
      for (const [index, title] of titles.entries()) {
        data.useIds(`h${index}`);
        await planning.createHabit({
          title,
          measurementType: 'COUNT',
          frequencyType: 'DAILY',
          normalTarget: 2,
          minimumTarget: 1,
          targetUnit: 'TIMES',
        });
      }
      await extra(data);
      return data;
    }
    // A planned task keeps the Now card off the habits.
    const withBlock = async (data: TestLocalData) => {
      data.useIds('task-block');
      await data.repositories.planning.createTask({
        title: 'Block',
        scheduledStart: '2026-09-22T12:00:00.000Z',
        scheduledEnd: '2026-09-22T13:00:00.000Z',
      });
    };

    it('lists them as tiles under a counter with Russian plurals', async () => {
      useLocaleStore.setState({ locale: 'ru' });
      await seedHabits(['Шахматы', 'Чтение'], withBlock);
      const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);
      expect(await findByText('Без времени в плане')).toBeOnTheScreen();
      expect(await findByText('2 привычки')).toBeOnTheScreen();
      expect(await findByTestId('habit-h0')).toBeOnTheScreen();
      expect(await findByTestId('habit-h1')).toBeOnTheScreen();
    });

    it('shows four tiles and expands the rest with «more»', async () => {
      await seedHabits(['A', 'B', 'C', 'D', 'E', 'F'], withBlock);
      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
      // Newest first: F, E, D, C show; B and A wait.
      expect(await findByTestId('habit-h5')).toBeOnTheScreen();
      expect(queryByTestId('habit-h1')).toBeNull();
      const more = await findByTestId('habit-tiles-more');
      expect(more).toHaveProp('accessibilityLabel', '2 more');
      await act(async () => fireEvent.press(more));
      expect(await findByTestId('habit-h0')).toBeOnTheScreen();
      expect(queryByTestId('habit-tiles-more')).toBeNull();
    });

    it('shows a habit with a block only in the plan, and hides the section when all are placed', async () => {
      await seedHabits(['Read', 'Write'], async (seed) => {
        for (const [id, habit, start] of [['task-read', 'h0', '12:00'], ['task-write', 'h1', '14:00']]) {
          seed.useIds(id);
          await seed.repositories.planning.createTask({
            title: id,
            habitId: habit,
            scheduledStart: `2026-09-22T${start}:00.000Z`,
            scheduledEnd: `2026-09-22T${start.slice(0, 2)}:30:00.000Z`,
          });
        }
      });
      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
      expect(await findByTestId('plan-row-task-write')).toBeOnTheScreen();
      expect(queryByTestId('habit-h0')).toBeNull();
      expect(queryByTestId('habit-h1')).toBeNull();
      expect(queryByTestId('today-untimed')).toBeNull();
    });

    it('reaches Start, Done, Minimum and Skip by long press and by accessibility actions', async () => {
      const data = await seedHabits(['LeetCode'], withBlock);
      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
      const tile = await findByTestId('habit-h0');
      expect(tile.props.accessibilityActions.map((action: { name: string }) => action.name)).toEqual(['done', 'minimum', 'skip', 'find-time']);
      expect(tile.props.accessibilityHint).toBe('Long press for actions');
      await act(async () => fireEvent(tile, 'accessibilityAction', { nativeEvent: { actionName: 'find-time' } }));
      expect(mockPush).toHaveBeenCalledWith(
        expect.objectContaining({ pathname: '/planner/schedule', params: { habitId: 'h0', date: '2026-09-22' } }),
      );
      await act(async () => fireEvent(tile, 'longPress'));
      expect(await findByTestId('habit-minimum-h0')).toBeOnTheScreen();
      expect(await findByTestId('habit-skip-h0')).toBeOnTheScreen();
      await act(async () => fireEvent.press(await findByTestId('habit-done-h0')));
      expect(queryByTestId('habit-actions-h0')).toBeNull();
      expect(await findByTestId('plan-row-habit:h0')).toBeOnTheScreen();
      expect(await data.repositories.tracking.listHabitEntries('h0')).toEqual([
        expect.objectContaining({ status: 'DONE' }),
      ]);
    });

    it('gives a habit whose block was missed yesterday its tile today', async () => {
      await seedHabits(['Read'], async (seed) => {
        await withBlock(seed);
        seed.useIds('task-old');
        await seed.repositories.planning.createTask({
          title: 'Yesterday block',
          habitId: 'h0',
          scheduledStart: '2026-09-21T10:00:00.000Z',
          scheduledEnd: '2026-09-21T10:30:00.000Z',
        });
      });
      const { findByTestId } = await renderWithClient(<TodayScreen />);
      expect(await findByTestId('habit-h0')).toBeOnTheScreen();
    });

    it('does not start anything from a settled row of work logged without a block', async () => {
      const data = await seedHabits(['Read'], async (seed) => {
        await withBlock(seed);
        await seed.repositories.tracking.upsertHabitEntry({ habitId: 'h0', localDate: '2026-09-22', status: 'MINIMUM', value: 1 });
      });
      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
      const row = await findByTestId('plan-row-habit:h0');
      await act(async () => fireEvent.press(row));
      expect(queryByTestId('today-start-error')).toBeNull();
      expect(await data.repositories.tracking.getActiveSession()).toBeNull();
      expect(mockPush).not.toHaveBeenCalledWith('/session');
    });

    it('shows a running habit session once, not also as a tile', async () => {
      const data = await seedHabits(['Read'], withBlock);
      await data.repositories.tracking.startSession({ habitId: 'h0' });
      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
      expect(await findByTestId('session-goal-block')).toBeOnTheScreen();
      expect(queryByTestId('habit-h0')).toBeNull();
    });

    it('opens the slot picker for the habit from «Find time»', async () => {
      await seedHabits(['LeetCode'], withBlock);
      const { findByTestId } = await renderWithClient(<TodayScreen />);
      fireEvent.press(await findByTestId('habit-h0-find-time'));
      expect(mockPush).toHaveBeenCalledWith(
        expect.objectContaining({ pathname: '/planner/schedule', params: { habitId: 'h0', date: '2026-09-22' } }),
      );
    });

    it('keeps tasks without a time in the same section and counts them', async () => {
      await seedHabits(['LeetCode'], async (data) => {
        await withBlock(data);
        data.useIds('task-loose');
        await data.repositories.planning.createTask({ title: 'Loose task' });
        data.useIds('task-loose-2');
        await data.repositories.planning.createTask({ title: 'Other loose task' });
      });
      const { findByText, findByTestId } = await renderWithClient(<TodayScreen />);
      expect(await findByText('Without time: 3')).toBeOnTheScreen();
      expect(await findByTestId('needs-time')).toBeOnTheScreen();
      expect(await findByTestId('find-time-task-loose')).toBeOnTheScreen();
    });
  });

  it('closes the day with two equal buttons: plan the day and log work', async () => {
    const data = await seedToday({ scheduledTask: false });
    await data.repositories.planning.createAvailabilityRule({
      dayOfWeek: 2,
      startTime: '13:00',
      endTime: '18:00',
      kind: 'AVAILABLE',
    });
    const { findByTestId } = await renderWithClient(<TodayScreen />);
    expect(await findByTestId('plan-my-day')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('log-work'));
    expect(mockPush).toHaveBeenCalledWith('/log');
  });

  it('shows only «Log work» when there is nothing to plan', async () => {
    await seedToday({ habit: false, scheduledTask: false });
    const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
    expect(await findByTestId('log-work')).toBeOnTheScreen();
    expect(queryByTestId('plan-my-day')).toBeNull();
    expect(queryByTestId('planning-needs-availability')).toBeNull();
  });

  it('shows a skeleton while the local database opens', async () => {
    holdLocalData();

    const { findByTestId } = await renderWithClient(<TodayScreen />);

    expect(await findByTestId('loading-skeleton')).toBeOnTheScreen();
  });

  describe('StreakHint on Today (STR003)', () => {
    it('shows one quiet risk line under the plan header and opens the slot picker from Find time', async () => {
      // Friday 2026-10-16 (3 days left: Fri, Sat, Sun), norm 3, 1 day done Mon → 2 needed, 3-2=1 <= 1.
      const data = await setupTestLocalData({ now: '2026-10-16T10:00:00.000Z', timezone: 'UTC' });
      const { planning, tracking } = data.repositories;
      const chess = await planning.createGoal({ title: 'Шахматы', color: 'violet' });
      const habit = await planning.createHabit({
        goalId: chess.id,
        title: 'Тактика',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 20,
      });
      await planning.setGoalStreakNorm(chess.id, '2026-10-12', 3);
      await tracking.createManualSession({
        habitId: habit.id,
        startedAt: '2026-10-12T10:00:00.000Z',
        durationMinutes: 20,
      });
      await planning.createTask({
        title: 'Deep work',
        scheduledStart: '2026-10-16T14:00:00.000Z',
        scheduledEnd: '2026-10-16T15:00:00.000Z',
      });
      useLocaleStore.setState({ locale: 'ru' });

      const { findByTestId } = await renderWithClient(<TodayScreen />);

      const hint = await findByTestId('today-streak-hint');
      expect(hint).toHaveTextContent(/Шахматы: осталось 3 дня, нужно ещё 2 раза/);
      fireEvent.press(await findByTestId('today-streak-hint-action'));
      expect(mockPush).toHaveBeenCalledWith(
        expect.objectContaining({
          pathname: '/planner/schedule',
          params: { habitId: habit.id, date: '2026-10-16' },
        }),
      );
    });

    it('hides StreakHint once today work for the at-risk track is logged', async () => {
      const data = await setupTestLocalData({ now: '2026-10-16T10:00:00.000Z', timezone: 'UTC' });
      const { planning, tracking } = data.repositories;
      const chess = await planning.createGoal({ title: 'Шахматы', color: 'violet' });
      const habit = await planning.createHabit({
        goalId: chess.id,
        title: 'Тактика',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 20,
      });
      await planning.setGoalStreakNorm(chess.id, '2026-10-12', 3);
      await tracking.createManualSession({
        habitId: habit.id,
        startedAt: '2026-10-12T10:00:00.000Z',
        durationMinutes: 20,
      });
      await tracking.createManualSession({
        habitId: habit.id,
        startedAt: '2026-10-16T09:00:00.000Z',
        durationMinutes: 20,
      });

      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);
      expect(await findByTestId('today-momentum')).toBeOnTheScreen();
      expect(queryByTestId('today-streak-hint')).toBeNull();
    });

    it('shows freeze protection without Find time on the last day when a freeze is held', async () => {
      // 4 met weeks earn 1 freeze; Sunday of week 5 has 2 of 3 done → last chance, freeze covers it.
      const data = await setupTestLocalData({ now: '2026-10-18T10:00:00.000Z', timezone: 'UTC' });
      const { planning, tracking } = data.repositories;
      const lang = await planning.createGoal({ title: 'Языки', color: 'rose' });
      const habit = await planning.createHabit({
        goalId: lang.id,
        title: 'Чтение',
        measurementType: 'BOOLEAN',
        frequencyType: 'DAILY',
      });
      await planning.setGoalStreakNorm(lang.id, '2026-09-14', 3);
      for (const week of ['2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']) {
        const [y, m, d] = week.split('-').map(Number);
        for (let offset = 0; offset < 3; offset += 1) {
          const day = new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
          await tracking.upsertHabitEntry({ habitId: habit.id, localDate: day, status: 'DONE' });
        }
      }
      await tracking.upsertHabitEntry({ habitId: habit.id, localDate: '2026-10-12', status: 'DONE' });
      await tracking.upsertHabitEntry({ habitId: habit.id, localDate: '2026-10-14', status: 'DONE' });
      useLocaleStore.setState({ locale: 'ru' });

      const { findByTestId, queryByTestId } = await renderWithClient(<TodayScreen />);

      expect(await findByTestId('today-streak-hint')).toHaveTextContent(
        /Языки: сегодня последний шанс на эту неделю · заморозка сохранит стрик/,
      );
      expect(queryByTestId('today-streak-hint-action')).toBeNull();
    });

    it('collapses two or more at-risk tracks into one summary line linking to tracks', async () => {
      const data = await setupTestLocalData({ now: '2026-10-16T10:00:00.000Z', timezone: 'UTC' });
      const { planning, tracking } = data.repositories;
      for (const title of ['Шахматы', 'Языки']) {
        const goal = await planning.createGoal({ title });
        const habit = await planning.createHabit({
          goalId: goal.id,
          title: `${title} daily`,
          measurementType: 'BOOLEAN',
          frequencyType: 'DAILY',
        });
        await planning.setGoalStreakNorm(goal.id, '2026-10-12', 3);
        await tracking.upsertHabitEntry({ habitId: habit.id, localDate: '2026-10-12', status: 'DONE' });
      }
      useLocaleStore.setState({ locale: 'ru' });

      const { findByTestId } = await renderWithClient(<TodayScreen />);

      expect(await findByTestId('today-streak-hint')).toHaveTextContent(
        /Шахматы и ещё 1 трек: норма недели под угрозой/,
      );
      fireEvent.press(await findByTestId('today-streak-hint-action'));
      expect(mockPush).toHaveBeenCalledWith('/goals');
    });
  });
});
