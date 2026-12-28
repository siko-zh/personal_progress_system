import { fireEvent, render } from '@testing-library/react-native';

import { calculateTrackStreak } from '@/local-data/progress/track-streak';
import { addDays } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { themeForScheme } from '@/theme';
import { StreakBadge } from './streak-badge';
import { StreakHint } from './streak-hint';
import { StreakPanel } from './streak-panel';
import { WeeklyNormPicker } from './weekly-norm-picker';

function activeStreakWithFreeze() {
  const start = '2026-08-03';
  const dates = new Set<string>();
  for (let week = 0; week < 4; week += 1) {
    for (let day = 0; day < 3; day += 1) dates.add(addDays(start, week * 7 + day));
  }
  const currentWeek = addDays(start, 4 * 7);
  dates.add(currentWeek); // Monday
  return calculateTrackStreak({
    goalId: 'g-chess',
    activeDates: dates,
    norms: [{ goalId: 'g-chess', effectiveWeek: start, weeklyNorm: 3 }],
    today: addDays(currentWeek, 4), // Friday
  });
}

describe('Streak components (STR002)', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
  });

  it('WeeklyNormPicker defaults to No streak, selects 1..7 and renders Russian help copy', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const onChange = jest.fn();
    const { getByTestId } = await render(<WeeklyNormPicker value={null} onChange={onChange} />);

    expect(getByTestId('weekly-norm-off')).toHaveProp('accessibilityState', {
      checked: true,
      disabled: false,
    });
    expect(getByTestId('weekly-norm-picker-help')).toHaveTextContent(
      /Стрик для этого трека не считается\./,
    );

    fireEvent.press(getByTestId('weekly-norm-3'));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('WeeklyNormPicker restates the selected numeric norm in Russian', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const { getByTestId } = await render(<WeeklyNormPicker value={3} onChange={jest.fn()} />);

    expect(getByTestId('weekly-norm-3')).toHaveProp('accessibilityState', {
      checked: true,
      disabled: false,
    });
    expect(getByTestId('weekly-norm-picker-help')).toHaveTextContent(/набирается 3 дня/);
  });

  it('StreakBadge renders days and freeze count without emoji and hides zero freezes', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const streak = activeStreakWithFreeze();
    const { getByTestId } = await render(<StreakBadge streak={streak} testID="badge" />);

    expect(getByTestId('badge')).toHaveProp('accessibilityLabel', 'Стрик 33 дня, 1 заморозка');
    expect(getByTestId('badge')).toHaveTextContent(/33 дня/);
    expect(getByTestId('badge')).not.toHaveTextContent(/[🔥❄]/);
  });

  it('StreakBadge hides freezes at 0 and suppresses ended streaks (no 0 days)', async () => {
    const ended = calculateTrackStreak({
      goalId: 'g-chess',
      activeDates: new Set(['2026-10-05', '2026-10-06', '2026-10-07']),
      norms: [{ goalId: 'g-chess', effectiveWeek: '2026-10-05', weeklyNorm: 3 }],
      today: '2026-10-20',
    });
    const { queryByTestId } = await render(<StreakBadge streak={ended} showQuietOff testID="badge" />);
    expect(queryByTestId('badge')).toBeNull();
  });

  it('StreakBadge shows quiet off text only when showQuietOff is enabled', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const disabled = calculateTrackStreak({
      goalId: 'g-chess',
      activeDates: new Set(),
      norms: [],
      today: '2026-10-16',
    });
    const { getByTestId } = await render(<StreakBadge streak={disabled} showQuietOff testID="badge" />);
    expect(getByTestId('badge')).toHaveTextContent('без стрика');
  });

  it('StreakPanel collapses to a single turn-on row when streak is off', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const onEnable = jest.fn();
    const disabled = calculateTrackStreak({
      goalId: 'g-chess',
      activeDates: new Set(),
      norms: [],
      today: '2026-10-16',
    });
    const { getByText, getByTestId } = await render(
      <StreakPanel streak={disabled} color="violet" onEnable={onEnable} />,
    );

    expect(getByText('Стрик выключен')).toBeOnTheScreen();
    fireEvent.press(getByTestId('streak-panel-enable'));
    expect(onEnable).toHaveBeenCalledTimes(1);
  });

  it('StreakPanel renders count, record, freezes, weekly norm, week strip and 8 recent weeks', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const streak = activeStreakWithFreeze();
    const { getByTestId, findByText } = await render(<StreakPanel streak={streak} color="violet" />);

    expect(getByTestId('streak-panel-days')).toHaveTextContent('33');
    expect(getByTestId('streak-panel-flame', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(getByTestId('streak-panel-day-1')).toHaveStyle({ backgroundColor: themeForScheme('light').colors.trackVioletFill });
    expect(getByTestId('streak-panel-freezes')).toHaveTextContent(/Заморозки 1 из 2/);
    expect(getByTestId('streak-panel-norm-value')).toHaveTextContent('1 из 3');
    expect(getByTestId('streak-panel-week-help')).toHaveTextContent(/Осталось 3 дня, нужно ещё 2 раза/);
    expect(getByTestId('streak-panel-recent-weeks')).toHaveTextContent(/1\/3/);
    expect(getByTestId('streak-panel-freeze-help')).toHaveTextContent(/после ещё 4 недель с нормой подряд/);

    fireEvent.press(getByTestId('streak-panel-rules-toggle'));
    expect(await findByText(/4 выполненные недели подряд дают заморозку/)).toBeOnTheScreen();
  });

  it('StreakPanel shows calm restart copy without 0 days after a streak ends', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const ended = calculateTrackStreak({
      goalId: 'g-chess',
      activeDates: new Set(['2026-10-05', '2026-10-06', '2026-10-07']),
      norms: [{ goalId: 'g-chess', effectiveWeek: '2026-10-05', weeklyNorm: 3 }],
      today: '2026-10-20',
    });
    const { getByTestId, queryByTestId } = await render(<StreakPanel streak={ended} color="violet" />);

    expect(queryByTestId('streak-panel-days')).toBeNull();
    expect(getByTestId('streak-panel-restart')).toHaveTextContent(
      'Новый стрик начнётся с первого дня работы',
    );
    expect(getByTestId('streak-panel-record')).toHaveTextContent(/Рекорд 7 дней/);
  });

  it('StreakHint renders single-track risk line with Find time action in Russian', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const onFindTime = jest.fn();
    const { getByTestId } = await render(
      <StreakHint trackName="Шахматы" daysLeft={3} needed={2} hasFreeze={false} onFindTime={onFindTime} />,
    );

    expect(getByTestId('today-streak-hint')).toHaveTextContent(
      /Шахматы: осталось 3 дня, нужно ещё 2 раза/,
    );
    fireEvent.press(getByTestId('today-streak-hint-action'));
    expect(onFindTime).toHaveBeenCalledTimes(1);
  });

  it('StreakHint notes freeze protection on the last day without urging via Find time', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const { getByTestId, queryByTestId } = await render(
      <StreakHint trackName="Языки" daysLeft={1} needed={1} hasFreeze onFindTime={jest.fn()} />,
    );

    expect(getByTestId('today-streak-hint')).toHaveTextContent(
      /Языки: сегодня последний шанс на эту неделю · заморозка сохранит стрик/,
    );
    expect(queryByTestId('today-streak-hint-action')).toBeNull();
  });

  it('StreakHint summarizes two or more tracks at risk in one line with View link', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const onViewAll = jest.fn();
    const { getByTestId } = await render(
      <StreakHint
        trackName="Шахматы"
        daysLeft={3}
        needed={2}
        hasFreeze={false}
        moreCount={1}
        onViewAll={onViewAll}
      />,
    );

    expect(getByTestId('today-streak-hint')).toHaveTextContent(
      /Шахматы и ещё 1 трек: норма недели под угрозой/,
    );
    fireEvent.press(getByTestId('today-streak-hint-action'));
    expect(onViewAll).toHaveBeenCalledTimes(1);
  });
});
