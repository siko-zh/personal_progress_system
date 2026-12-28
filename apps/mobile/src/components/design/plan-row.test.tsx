import { fireEvent, render } from '@testing-library/react-native';

import { HabitTile, NowCard, PlanRow } from './index';
import { themeForScheme } from '@/theme';
import { trackColors } from '@/theme/track-color';

describe('PlanRow', () => {
  it('shows time, title and track, and reads them all out with the state', async () => {
    const onPress = jest.fn();
    const { findByTestId, findByText } = await render(
      <PlanRow
        time="19:00"
        title="Spring Boot · 20m"
        state="open"
        stateLabel="Not done yet"
        track={{ name: 'Java', color: 'violet' }}
        onPress={onPress}
        testID="row"
      />,
    );
    expect(await findByText('19:00')).toBeOnTheScreen();
    expect(await findByText('Java')).toBeOnTheScreen();
    const row = await findByTestId('row');
    expect(row).toHaveProp('accessibilityLabel', '19:00, Spring Boot · 20m, Not done yet, Java');
    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(['open', 'minimum', 'done'] as const)('renders the %s state without striking the title', async (state) => {
    const { findByText } = await render(
      <PlanRow time="08:00" title="Read" state={state} stateLabel={state} />,
    );
    const title = await findByText('Read');
    expect(title).not.toHaveStyle({ textDecorationLine: 'line-through' });
    if (state !== 'open') expect(title).toHaveStyle({ fontFamily: 'Nunito_600SemiBold' });
  });

  it('is not tappable without onPress', async () => {
    const { findByTestId } = await render(<PlanRow time="08:00" title="Read" state="done" stateLabel="Done" testID="row" />);
    expect(await findByTestId('row')).not.toHaveProp('accessibilityRole');
  });
});

describe('HabitTile and PlanRow surfaces', () => {
  const violet = trackColors(themeForScheme('light').colors, 'violet');
  const track = { name: 'Java', color: 'violet' } as const;

  it('fills a tracked habit tile and writes every text in the on colour', async () => {
    const view = await render(
      <HabitTile name="Read" track={track} value="20" target="/ 20 min" onPress={jest.fn()} testID="tile" />,
    );
    expect(view.getByTestId('tile')).toHaveStyle({ backgroundColor: violet.fill });
    for (const text of ['Java', 'Read', ' / 20 min']) {
      expect(view.getByText(text)).toHaveStyle({ color: violet.on });
    }
  });

  it('keeps a skipped habit tile calm: tint, no fill', async () => {
    const view = await render(
      <HabitTile name="Read" track={track} skippedLabel="Skipped" onPress={jest.fn()} testID="tile" />,
    );
    expect(view.getByTestId('tile')).toHaveStyle({ backgroundColor: violet.tint, borderWidth: 2 });
    expect(view.getByText('Skipped')).toHaveStyle({ color: themeForScheme('light').colors.textSecondary });
  });

  it('fills a done plan row', async () => {
    const view = await render(
      <PlanRow time="08:00" title="Read" state="done" stateLabel="Done" track={track} testID="row" />,
    );
    expect(view.getByTestId('row-card')).toHaveStyle({ backgroundColor: violet.fill });
    expect(view.getByText('Read')).toHaveStyle({ color: violet.on });
  });

  it.each(['open', 'minimum'] as const)('leaves a %s plan row unfilled', async (state) => {
    const view = await render(
      <PlanRow time="08:00" title="Read" state={state} stateLabel={state} track={track} testID="row" />,
    );
    expect(view.getByTestId('row-card')).not.toHaveStyle({ backgroundColor: violet.fill });
  });
});

describe('NowCard', () => {
  it('shows the mode line, title, meta, track and one action', async () => {
    const onPress = jest.fn();
    const { findByText, findByTestId } = await render(
      <NowCard
        eyebrow="Now · until 19:45"
        title="Kafka consumer"
        meta="19:00–19:45"
        track={{ name: 'Java', color: 'violet' }}
        time="19:00"
        action={{ title: 'Start focus', onPress, testID: 'go', play: true }}
        secondaryAction={{ title: 'Find time', onPress: jest.fn(), testID: 'later' }}
        testID="now"
      />,
    );
    expect(await findByText('Now · until 19:45')).toBeOnTheScreen();
    expect(await findByText('Kafka consumer')).toBeOnTheScreen();
    expect(await findByText('19:00–19:45')).toBeOnTheScreen();
    expect(await findByText('Java')).toBeOnTheScreen();
    expect(await findByText('19:00')).toBeOnTheScreen();
    expect(await findByTestId('later')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('go'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(['In 25m', 'Recovery'])('carries the %s mode', async (eyebrow) => {
    const { findByText } = await render(
      <NowCard eyebrow={eyebrow} title="Study" action={{ title: 'Go', onPress: jest.fn() }} />,
    );
    expect(await findByText(eyebrow)).toBeOnTheScreen();
  });
});
