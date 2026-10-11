import { render } from '@testing-library/react-native';

import { useLocaleStore } from '@/store/locale';
import { MomentumView } from './momentum-view';

describe('MomentumView', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
  });

  it('renders score, trend, pace state and streak context separately', async () => {
    const { findByText, findByTestId, findByLabelText } = await render(
      <MomentumView score={62} weekChange={5} streak={3} trend7d={58.1} />,
    );

    expect(await findByText('62')).toBeOnTheScreen();
    expect(await findByText('Momentum')).toBeOnTheScreen();
    expect(await findByText('Steady pace')).toBeOnTheScreen();
    expect(await findByText('+5 this week')).toBeOnTheScreen();
    expect(await findByText('7-day average 58')).toBeOnTheScreen();
    expect(await findByTestId('momentum-streak')).toBeOnTheScreen();
    expect(await findByText('Streak · 3 days')).toBeOnTheScreen();
    expect(await findByLabelText('Momentum 62 out of 100, Steady pace')).toBeOnTheScreen();
  });

  it('renders quiet state with negative change and singular day', async () => {
    const { findByText, findByTestId } = await render(
      <MomentumView score={18} weekChange={-4} streak={1} trend7d={21.9} />,
    );

    expect(await findByText('-4 this week')).toBeOnTheScreen();
    expect(await findByText('Building pace')).toBeOnTheScreen();
    expect(await findByText('Streak · 1 day')).toBeOnTheScreen();
    expect(await findByTestId('momentum-streak')).toBeOnTheScreen();
  });

  it('clamps the meter for out-of-range scores', async () => {
    const { findByText, getByTestId } = await render(
      <MomentumView score={140} weekChange={0} streak={0} trend7d={0} />,
    );

    expect(await findByText('100')).toBeOnTheScreen();
    expect(getByTestId('momentum-meter')).toBeOnTheScreen();
  });
});
