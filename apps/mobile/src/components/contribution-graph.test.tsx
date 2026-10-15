import { act, fireEvent, render } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

import type { HeatmapDayDto } from '@/features/progress/use-history';
import { useLocaleStore } from '@/store/locale';
import { ContributionGraph } from './contribution-graph';

function day(date: string, value: number): HeatmapDayDto {
  return {
    date,
    value,
    momentumScore: value,
    workMinutes: value,
    completedTasks: 0,
    completedHabits: 0,
    minimumDay: null,
  };
}

/** Monday 10 August … Sunday 4 October 2026: eight full weeks, August into September. */
const DAYS = Array.from({ length: 56 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 7, 10 + index)).toISOString().slice(0, 10);
  return day(date, index % 4 === 0 ? 0 : (index * 7) % 100);
});

describe('ContributionGraph', () => {
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('opens on the newest week whenever the map or its weeks are laid out', async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, 'scrollToEnd');
    const view = await render(<ContributionGraph days={DAYS} selected={null} onSelect={() => {}} />);

    const scroll = view.getByTestId('heatmap-scroll');
    await act(async () => {
      fireEvent(scroll, 'contentSizeChange', 140, 150);
      fireEvent(scroll, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 120, height: 150 } } });
    });

    expect(scrollToEnd).toHaveBeenCalledTimes(2);
    expect(scrollToEnd).toHaveBeenCalledWith({ animated: false });
    scrollToEnd.mockRestore();
  });

  it('labels weekdays and months in the current language and explains the scale', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const view = await render(<ContributionGraph days={DAYS} selected={null} onSelect={() => {}} />);

    expect(view.getByText('пн')).toBeOnTheScreen();
    expect(view.getByText('ср')).toBeOnTheScreen();
    expect(view.getByText('пт')).toBeOnTheScreen();
    expect(view.getByText('авг.')).toBeOnTheScreen();
    expect(view.getByText('сент.')).toBeOnTheScreen();
    expect(view.getByTestId('heatmap-legend')).toHaveTextContent(/Меньше.*Больше/);
  });
});
