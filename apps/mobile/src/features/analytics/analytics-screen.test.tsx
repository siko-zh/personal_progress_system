import { act, fireEvent } from '@testing-library/react-native';

import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { themeForScheme } from '@/theme';
import { renderWithClient } from '@/testing/render';
import { loadWeeklyReport } from './analytics-read-model';
import { AnalyticsScreen } from './analytics-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

// Wednesday of ISO week 39; the current week started on Monday 21 September.
const NOW = '2026-09-23T18:00:00.000Z';
const MONDAYS = ['08-10', '08-17', '08-24', '08-31', '09-07', '09-14', '09-21'];
const TUESDAYS = ['08-11', '08-18', '08-25', '09-01', '09-08', '09-15', '09-22'];
const WEDNESDAYS = ['09-02', '09-09', '09-16'];

async function session(data: TestLocalData, day: string, hour: string, minutes: number, note?: string) {
  await data.repositories.tracking.createManualSession({
    startedAt: `2026-${day}T${hour}:00:00.000Z`,
    durationMinutes: minutes,
    resultNote: note,
  });
}

/** Eight weeks: Mondays 2×90 min, Tuesdays and Wednesdays 45 min; this week 5h. */
async function seedHistory({ longHistory = true } = {}) {
  const data = await setupTestLocalData({ now: NOW });
  const { planning } = data.repositories;
  const mondays = longHistory ? MONDAYS : MONDAYS.slice(-1);
  for (const monday of mondays) {
    await session(data, monday, '08', 90);
    await session(data, monday, '10', 90);
  }
  for (const tuesday of longHistory ? TUESDAYS : TUESDAYS.slice(-1)) {
    await session(data, tuesday, '08', 45);
  }
  for (const wednesday of longHistory ? WEDNESDAYS : []) {
    await session(data, wednesday, '08', 45);
  }
  await session(data, '09-23', '08', 75, 'Shipped calendar conflict checks');

  data.useIds('task-done', 'task-skipped', 'task-missed');
  await planning.createTask({
    title: 'Draft API',
    scheduledStart: '2026-09-21T13:00:00.000Z',
    scheduledEnd: '2026-09-21T14:00:00.000Z',
  });
  await planning.createTask({
    title: 'Write tests',
    scheduledStart: '2026-09-22T13:00:00.000Z',
    scheduledEnd: '2026-09-22T14:00:00.000Z',
  });
  await planning.createTask({
    title: 'Review notes',
    scheduledStart: '2026-09-23T09:00:00.000Z',
    scheduledEnd: '2026-09-23T10:00:00.000Z',
  });
  await planning.updateTask('task-done', { status: 'COMPLETED' });
  await planning.updateTask('task-skipped', { status: 'SKIPPED', skipReason: 'NO_TIME' });
  return data;
}

describe('AnalyticsScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
  });

  it('renders the local weekly summary, observed patterns and skip reasons', async () => {
    await seedHistory();

    const { findByText, findByTestId } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Statistics')).toBeOnTheScreen();
    expect(await findByText('Sep 21 – Sep 27 · current week')).toBeOnTheScreen();
    expect(await findByTestId('stats-week-hero')).toHaveTextContent(/5h/);
    expect(await findByTestId('stats-week-delta')).toHaveTextContent('+30m vs last week');
    expect(await findByTestId('stats-daily-bars')).toBeOnTheScreen();
    // Wednesday: the days that already began, not the whole week.
    expect(await findByText('3 of 3')).toBeOnTheScreen();
    expect(await findByText('Calendar blocks')).toBeOnTheScreen();
    expect(await findByText('1 done')).toBeOnTheScreen();
    expect(await findByText('2 missed')).toBeOnTheScreen();
    expect(await findByText('last 90 days')).toBeOnTheScreen();
    expect(await findByText('Shipped calendar conflict checks')).toBeOnTheScreen();
    expect(await findByText('Mondays')).toBeOnTheScreen();
    // 14 Monday sessions of 90 min vs 11 other sessions averaging 47.7 min.
    expect(await findByText('+88.6%')).toBeOnTheScreen();
    expect(await findByText('No time')).toBeOnTheScreen();
    expect(await findByText('08:00–11:00')).toBeOnTheScreen();
    expect(await findByText(/Schedule demanding work on Monday: historically your best day/)).toBeOnTheScreen();
  });

  it('navigates to previous weeks and disables next on the current week', async () => {
    await seedHistory();

    const { findByTestId, findByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByTestId('stats-next-week')).toBeDisabled();
    await act(async () => fireEvent.press(await findByTestId('stats-prev-week')));

    expect(await findByText('Sep 14 – Sep 20')).toBeOnTheScreen();
    expect(await findByTestId('stats-week-hero')).toHaveTextContent(/4h 30m/);
    expect(await findByTestId('stats-next-week')).not.toBeDisabled();
  });

  it('paints a day bar with the track fill colour', async () => {
    const data = await setupTestLocalData({ now: NOW });
    data.useIds('goal-java', 'habit-java');
    await data.repositories.planning.createGoal({ title: 'Java', color: 'amber' });
    await data.repositories.planning.createHabit({
      title: 'Spring',
      goalId: 'goal-java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      targetUnit: 'MINUTES',
    });
    await data.repositories.tracking.createManualSession({
      habitId: 'habit-java',
      startedAt: '2026-09-21T08:00:00.000Z',
      durationMinutes: 60,
    });

    const { findByTestId } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByTestId('stats-bar-2026-09-21-0', { includeHiddenElements: true })).toHaveStyle({
      backgroundColor: themeForScheme('light').colors.trackAmberFill,
    });
  });

  it('gives every weekly track its palette colour', async () => {
    const data = await setupTestLocalData({ now: NOW });
    data.useIds('goal-java');
    await data.repositories.planning.createGoal({ title: 'Java', color: 'amber' });

    const report = await loadWeeklyReport(data);

    expect(report.byTrack).toEqual([expect.objectContaining({ goalId: 'goal-java', title: 'Java', color: 'amber' })]);
  });

  it('breaks the week down by track with when each was last worked on', async () => {
    const data = await setupTestLocalData({ now: NOW });
    const { planning, tracking } = data.repositories;
    data.useIds('goal-english', 'goal-java', 'goal-diploma', 'goal-piano', 'habit-java', 'habit-diploma');
    // English is older than the 56-day lookup; Piano was created today.
    data.setNow('2026-07-01T09:00:00.000Z');
    await planning.createGoal({ title: 'English' });
    data.setNow(NOW);
    await planning.createGoal({ title: 'Java' });
    await planning.createGoal({ title: 'Diploma' });
    await planning.createGoal({ title: 'Piano' });
    for (const [goalId, title] of [['goal-java', 'Spring'], ['goal-diploma', 'Chapter 2']] as const) {
      await planning.createHabit({
        title,
        goalId,
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        targetUnit: 'MINUTES',
      });
    }
    await tracking.createManualSession({
      habitId: 'habit-java',
      startedAt: '2026-09-22T08:00:00.000Z',
      durationMinutes: 60,
      resultNote: 'JWT filter',
    });
    await tracking.createManualSession({
      habitId: 'habit-diploma',
      startedAt: '2026-09-14T08:00:00.000Z',
      durationMinutes: 45,
    });
    await tracking.createManualSession({ startedAt: '2026-09-23T07:00:00.000Z', durationMinutes: 30 });

    const { findByTestId, getAllByTestId } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByTestId('weekly-track-goal-java')).toHaveTextContent(
      /Java.*1h.*1 session · 1 result · Last worked yesterday/,
    );
    expect(await findByTestId('weekly-track-goal-diploma')).toHaveTextContent(
      /Diploma.*No work on it this week · Last worked 9 days ago/,
    );
    // The lookup reaches as far back as the report's evidence: 56 days.
    expect(await findByTestId('weekly-track-goal-english')).toHaveTextContent(
      /English.*No recorded work in the last 56 days/,
    );
    expect(await findByTestId('weekly-track-goal-piano')).toHaveTextContent(/Piano.*No work on it yet/);
    expect(await findByTestId('weekly-untracked')).toHaveTextContent(/Outside tracks/);
    expect(getAllByTestId(/^weekly-track-/).map((row) => row.props.testID)).toEqual([
      'weekly-track-goal-java',
      'weekly-track-goal-diploma',
      'weekly-track-goal-english',
      'weekly-track-goal-piano',
    ]);
  });

  it('shows honest placeholders without data', async () => {
    await setupTestLocalData({ now: NOW });

    const { findByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Patterns need lived evidence.')).toBeOnTheScreen();
    expect(await findByText('Strongest days')).toBeOnTheScreen();
  });

  it('localizes system recommendations, patterns and units in Russian', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    await seedHistory();

    const { findAllByText, findByTestId, findByText, queryByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Статистика')).toBeOnTheScreen();
    expect(await findByTestId('stats-week-hero')).toHaveTextContent(/5 ч/);
    // Strongest day of the week and the Monday pattern.
    expect(await findAllByText('Понедельник')).toHaveLength(2);
    expect(await findByText('Нет времени')).toBeOnTheScreen();
    expect(await findByText('3 из 3')).toBeOnTheScreen();
    expect(await findByText('Shipped calendar conflict checks')).toBeOnTheScreen();
    expect(await findByText(/наблюдаемая связь, не доказанная причина/)).toBeOnTheScreen();
    expect(await findByText(/Планируйте сложную работу на понедельник: по вашей истории это самый продуктивный день/)).toBeOnTheScreen();
    expect(queryByText(/historically your best day/)).toBeNull();
  });

  it('suppresses strongest-time claims and patterns while the sample is small', async () => {
    await seedHistory({ longHistory: false });

    const { findByText, queryByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Early signal')).toBeOnTheScreen();
    expect(await findByText(/after at least 10 active days/)).toBeOnTheScreen();
    expect(await findByText('Appear after 10 observations')).toBeOnTheScreen();
    expect(await findByText('3 of 10')).toBeOnTheScreen();
    expect(queryByText('Where your rhythm is strongest')).toBeNull();
    expect(queryByText('Mondays')).toBeNull();
  });

  it('shows an error with retry when local data cannot be read', async () => {
    failLocalData();

    const { findByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });

  it('displays StreakBadge in Tracks this week only for tracks with an active streak', async () => {
    const data = await setupTestLocalData({ now: NOW, timezone: 'UTC' });
    const { planning, tracking } = data.repositories;
    const chess = await planning.createGoal({ title: 'Chess', color: 'violet' });
    const java = await planning.createGoal({ title: 'Java', color: 'teal' });
    await planning.setGoalStreakNorm(chess.id, '2026-09-21', 3);
    const task = await planning.createTask({ goalId: chess.id, title: 'Tactics' });
    await tracking.createManualSession({ taskId: task.id, startedAt: '2026-09-21T10:00:00.000Z', durationMinutes: 30 });

    const { findByTestId, queryByTestId } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByTestId(`track-streak-badge-${chess.id}`)).toHaveTextContent(/3 days/);
    expect(queryByTestId(`track-streak-badge-${java.id}`)).toBeNull();
  });
});
