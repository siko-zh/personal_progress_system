import { render } from '@testing-library/react-native';

import { TrackBreakdown } from './track-breakdown';
import { themeForScheme } from '@/theme';
import { useLocaleStore } from '@/store/locale';

beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

const tracks = [
  { key: 'a', name: 'Java', color: 'teal', minutes: 135 },
  { key: 'b', name: 'English', color: 'violet', minutes: 50 },
] as const;

describe('TrackBreakdown', () => {
  it('shows the total, a segment per track proportional to minutes, and a legend', async () => {
    const view = await render(<TrackBreakdown tracks={tracks} testID="tb" />);
    expect(view.getByText('3h 5m planned')).toBeOnTheScreen();
    expect(view.getByText('Today by track')).toBeOnTheScreen();
    expect(view.getByText('Java · 2h 15m')).toBeOnTheScreen();
    expect(view.getByText('English · 50m')).toBeOnTheScreen();
    expect(view.getByTestId('track-breakdown-segment-0', { includeHiddenElements: true })).toHaveStyle({ flexGrow: 135 });
    const { colors } = themeForScheme('light');
    expect(view.getByTestId('track-breakdown-segment-0', { includeHiddenElements: true })).toHaveStyle({
      backgroundColor: colors.trackTealFill,
    });
    expect(view.getByTestId('track-breakdown-segment-1', { includeHiddenElements: true })).toHaveStyle({ flexGrow: 50 });
  });

  it('renders nothing without planned minutes', async () => {
    const view = await render(<TrackBreakdown tracks={[]} testID="tb" />);
    expect(view.queryByTestId('tb')).toBeNull();
  });
});
