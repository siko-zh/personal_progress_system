import { render } from '@testing-library/react-native';

import { TodayScreen } from './today-screen';

describe('TodayScreen', () => {
  it('answers the primary question of the Today tab', async () => {
    const { getByText } = await render(<TodayScreen />);

    expect(getByText('Today')).toBeOnTheScreen();
    expect(getByText('What should I do now?')).toBeOnTheScreen();
  });
});
