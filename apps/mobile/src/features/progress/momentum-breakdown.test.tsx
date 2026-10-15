import { render } from '@testing-library/react-native';

import type { MomentumBreakdown } from '@/local-data/progress/momentum';
import { useLocaleStore } from '@/store/locale';
import { MomentumBreakdownView, momentumHint } from './momentum-breakdown';

/** momentum-spec §10: Diploma 60 min today, three of three tracks this week, 4 of 7 days. */
const SPEC_EXAMPLE: MomentumBreakdown = {
  workScore: 12.5,
  goalScore: 25,
  consistencyScore: (15 * 4) / 7,
  recoveryScore: 10,
  workMinutes: 60,
  goalsTouchedLast7: 3,
  activeGoals: 3,
  activeDaysLast7: 4,
  inactiveStreakBefore: 0,
  activeToday: true,
};

describe('MomentumBreakdownView', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('shows the four components with the evidence behind them', async () => {
    const view = await render(<MomentumBreakdownView breakdown={SPEC_EXAMPLE} />);

    expect(view.getByTestId('momentum-breakdown-work')).toHaveTextContent(/12\.5 \/ 50.*60 min today/);
    expect(view.getByTestId('momentum-breakdown-tracks')).toHaveTextContent(/25 \/ 25.*3 of 3 tracks/);
    expect(view.getByTestId('momentum-breakdown-consistency')).toHaveTextContent(/8\.6 \/ 15.*4 of 7 days/);
    expect(view.getByTestId('momentum-breakdown-return')).toHaveTextContent(/10 \/ 10/);
    expect(view.getByTestId('momentum-hint')).toHaveTextContent('Another 30 minutes of focus adds about 6.3.');
  });

  it('points to the step that raises Momentum most', () => {
    expect(momentumHint({ ...SPEC_EXAMPLE, activeToday: false })).toMatch(/Any completed action today/);
    expect(momentumHint({ ...SPEC_EXAMPLE, goalsTouchedLast7: 1, goalScore: 25 / 3 })).toBe(
      'A step in a track you have not touched this week adds about 8.3.',
    );
    expect(momentumHint({ ...SPEC_EXAMPLE, workMinutes: 240, workScore: 50 })).toBe(
      'Today is at full pace. Coming back tomorrow keeps it.',
    );
    useLocaleStore.setState({ locale: 'ru' });
    expect(momentumHint(SPEC_EXAMPLE)).toBe('Ещё 30 минут работы добавят около 6,3.');
  });
});
