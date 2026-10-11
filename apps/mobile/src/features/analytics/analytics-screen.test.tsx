import { failLocalData, setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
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

    const { findByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Statistics')).toBeOnTheScreen();
    expect(await findByText('This week · Week 39')).toBeOnTheScreen();
    expect(await findByText('5h')).toBeOnTheScreen();
    expect(await findByText('+11% vs last week')).toBeOnTheScreen();
    expect(await findByText('3 of 7 active days')).toBeOnTheScreen();
    expect(await findByText('Missed blocks')).toBeOnTheScreen();
    expect(await findByText('Shipped calendar conflict checks')).toBeOnTheScreen();
    expect(await findByText('Mondays')).toBeOnTheScreen();
    // 14 Monday sessions of 90 min vs 11 other sessions averaging 47.7 min.
    expect(await findByText('+88.6%')).toBeOnTheScreen();
    expect(await findByText('No time')).toBeOnTheScreen();
    expect(await findByText('08:00–11:00')).toBeOnTheScreen();
    expect(await findByText(/Schedule demanding work on Monday: historically your best day/)).toBeOnTheScreen();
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

    const { findAllByText, findByText, queryByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Статистика')).toBeOnTheScreen();
    expect(await findByText('5 ч')).toBeOnTheScreen();
    // Strongest day of the week and the Monday pattern.
    expect(await findAllByText('Понедельник')).toHaveLength(2);
    expect(await findByText('Нет времени')).toBeOnTheScreen();
    expect(await findByText('3 из 7 активных дней')).toBeOnTheScreen();
    expect(await findByText('Shipped calendar conflict checks')).toBeOnTheScreen();
    expect(await findByText(/наблюдаемая связь, не доказанная причина/)).toBeOnTheScreen();
    expect(await findByText(/по вашей истории он самый продуктивный/)).toBeOnTheScreen();
    expect(queryByText(/historically your best day/)).toBeNull();
  });

  it('suppresses strongest-time claims and patterns while the sample is small', async () => {
    await seedHistory({ longHistory: false });

    const { findByText, queryByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Early signal')).toBeOnTheScreen();
    expect(await findByText(/after at least 10 active days/)).toBeOnTheScreen();
    expect(await findByText(/No reliable pattern yet/)).toBeOnTheScreen();
    expect(queryByText('Where your rhythm is strongest')).toBeNull();
    expect(queryByText('Mondays')).toBeNull();
  });

  it('shows an error with retry when local data cannot be read', async () => {
    failLocalData();

    const { findByText } = await renderWithClient(<AnalyticsScreen />);

    expect(await findByText('Something went wrong')).toBeOnTheScreen();
  });
});
