import { render } from '@testing-library/react-native';

import { MomentumView } from './momentum-view';

describe('MomentumView', () => {
  it('renders score, trend, pace state and streak context separately', async () => {
    const { findByText, findByLabelText } = await render(
      <MomentumView score={62} weekChange={5} streak={3} trend7d={58.1} />,
    );

    expect(await findByText('62')).toBeOnTheScreen();
    expect(await findByText('↑ +5 this week')).toBeOnTheScreen();
    expect(await findByText('Current pace · Steady')).toBeOnTheScreen();
    expect(await findByText('Streak: 3 days · 7-day avg 58')).toBeOnTheScreen();
    expect(await findByLabelText('Pace meter 12 of 20')).toBeOnTheScreen();
  });

  it('renders quiet state with negative change and singular day', async () => {
    const { findByText, findByLabelText } = await render(
      <MomentumView score={18} weekChange={-4} streak={1} trend7d={21.9} />,
    );

    expect(await findByText('↓ -4 this week')).toBeOnTheScreen();
    expect(await findByText('Current pace · Quiet')).toBeOnTheScreen();
    expect(await findByText('Streak: 1 day · 7-day avg 22')).toBeOnTheScreen();
    expect(await findByLabelText('Pace meter 4 of 20')).toBeOnTheScreen();
  });

  it('clamps the meter for out-of-range scores', async () => {
    const { findByLabelText } = await render(
      <MomentumView score={140} weekChange={0} streak={0} trend7d={0} />,
    );

    expect(await findByLabelText('Pace meter 20 of 20')).toBeOnTheScreen();
  });
});
