import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { useState } from 'react';

import { TRACK_COLOR_KEYS, type TrackColorKey } from '@/local-data/track-colors';
import { useLocaleStore } from '@/store/locale';
import { themeForScheme } from '@/theme';
import { trackColors } from '@/theme/track-color';
import { TrackColorPicker, TrackTag } from './index';

const colors = themeForScheme('light').colors;

beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

describe('TrackTag', () => {
  it('default: tint fill, base label, name always shown', async () => {
    const view = await render(<TrackTag name="Java" color="rose" testID="tag" />);
    const { base, tint } = trackColors(colors, 'rose');
    expect(StyleSheet.flatten(view.getByTestId('tag').props.style).backgroundColor).toBe(tint);
    expect(StyleSheet.flatten(view.getByText('Java').props.style).color).toBe(base);
  });

  it('dot adds a dot, onAccent has no fill, an accentHeroText label and outline', async () => {
    const dot = await render(<TrackTag name="Java" color="teal" variant="dot" testID="tag" />);
    expect(dot.getByTestId('tag').children).toHaveLength(2);
    await dot.unmount();
    const onAccent = await render(<TrackTag name="Java" color="teal" variant="onAccent" testID="tag" />);
    expect(StyleSheet.flatten(onAccent.getByTestId('tag').props.style).backgroundColor).toBe('transparent');
    expect(StyleSheet.flatten(onAccent.getByText('Java').props.style).color).toBe(colors.accentHeroText);
    expect(StyleSheet.flatten(onAccent.getByTestId('tag').props.style).borderColor).toBe(colors.accentHeroText);
  });
});

describe('TrackColorPicker', () => {
  function Harness({ onChange }: { onChange: (key: TrackColorKey) => void }) {
    const [value, setValue] = useState<TrackColorKey>('teal');
    return <TrackColorPicker value={value} onChange={(key) => { setValue(key); onChange(key); }} trackName="Diploma" />;
  }

  it('has eight radios with colour names, one checked, and a live preview', async () => {
    const onChange = jest.fn();
    const view = await render(<Harness onChange={onChange} />);
    expect(view.getAllByRole('radio')).toHaveLength(TRACK_COLOR_KEYS.length);
    expect(view.getByLabelText('Teal')).toHaveProp('accessibilityState', { checked: true });
    expect(view.getByLabelText('Slate')).toHaveProp('accessibilityState', { checked: false });
    expect(view.getByTestId('track-color-preview')).toHaveTextContent('Diploma');

    await fireEvent.press(view.getByTestId('track-color-violet'));
    expect(onChange).toHaveBeenCalledWith('violet');
    expect(view.getByLabelText('Violet')).toHaveProp('accessibilityState', { checked: true });
    expect(view.getByText('✓')).toBeOnTheScreen();
  });

  it('gives every colour a real 44 px touch area in a balanced 4×2 grid without overlapping', async () => {
    const view = await render(<Harness onChange={jest.fn()} />);
    for (const key of TRACK_COLOR_KEYS) {
      const style = StyleSheet.flatten(view.getByTestId(`track-color-${key}`).props.style);
      expect(style).toMatchObject({ width: 44, height: 44 });
      expect(view.getByTestId(`track-color-${key}`)).not.toHaveProp('hitSlop');
    }
    expect(StyleSheet.flatten(view.getByLabelText('Track color').props.style)).toMatchObject({ gap: 6 });
  });

  it('names the colours in Russian', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const view = await render(<Harness onChange={jest.fn()} />);
    expect(view.getByLabelText('Бирюзовый')).toBeOnTheScreen();
    expect(view.getByText('Цвет трека')).toBeOnTheScreen();
  });
});
