import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ActionRow } from './action-row';
import { Button } from './button';
import { Card } from './card';
import { SegmentedControl } from './segmented-control';
import { Screen } from './screen';
import { SheetScreen } from './sheet';
import { EmptyView, ErrorView, LoadingView } from './states';
import { TextField } from './text-field';
import { useLocaleStore } from '@/store/locale';

beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

describe('Button', () => {
  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<Button title="Save" onPress={onPress} />);

    fireEvent.press(getByText('Save'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<Button title="Save" onPress={onPress} disabled />);

    fireEvent.press(getByText('Save'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('does not call onPress while loading', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(
      <Button title="Save" onPress={onPress} loading testID="btn" />,
    );

    fireEvent.press(getByTestId('btn'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('keeps the primary edge while loading and cannot be pressed', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(<Button title="Save" onPress={onPress} loading testID="btn" />);

    fireEvent.press(getByTestId('btn'));

    expect(onPress).not.toHaveBeenCalled();
    expect(getByTestId('btn')).toHaveStyle({ opacity: 0.5, boxShadow: '0 4px 0 0 #D9A000' });
  });

  it.each([
    ['lg', 48, 14],
    ['md', 40, 10],
    ['sm', 32, 10],
  ] as const)('size %s is %i px high with radius %i', async (size, minHeight, borderRadius) => {
    const { getByRole } = await render(<Button title="Go" size={size} onPress={() => {}} />);

    expect(getByRole('button', { name: 'Go' })).toHaveStyle({ minHeight, borderRadius });
  });

  it('defaults to the lg size and keeps compact actions touchable via hitSlop', async () => {
    const { getByRole } = await render(
      <>
        <Button title="Big" onPress={() => {}} />
        <Button title="Small" size="sm" onPress={() => {}} />
      </>,
    );

    expect(getByRole('button', { name: 'Big' })).toHaveStyle({ minHeight: 48 });
    expect(getByRole('button', { name: 'Small' }).props.hitSlop).toBe(6);
  });

  it('renders the tones: yellow primary, raised quiet, red danger, flat ghost', async () => {
    const { getByRole } = await render(
      <>
        <Button title="Primary" onPress={() => {}} />
        <Button title="Danger" variant="danger" onPress={() => {}} />
        <Button title="Quiet" variant="quiet" onPress={() => {}} />
        <Button title="Ghost" variant="ghost" onPress={() => {}} />
      </>,
    );

    expect(getByRole('button', { name: 'Primary' })).toHaveStyle({ backgroundColor: '#FFD02E', boxShadow: '0 4px 0 0 #D9A000' });
    expect(getByRole('button', { name: 'Danger' })).toHaveStyle({ backgroundColor: '#C4283F', boxShadow: '0 4px 0 0 #8C1A2C' });
    expect(getByRole('button', { name: 'Quiet' })).toHaveStyle({ borderWidth: 2, borderColor: '#D8E2F0', boxShadow: '0 3px 0 0 #D8E2F0' });
    expect(getByRole('button', { name: 'Ghost' })).toHaveStyle({ backgroundColor: 'transparent', borderWidth: 0 });
  });
});

describe('TextField', () => {
  it('reports text changes', async () => {
    const onChangeText = jest.fn();
    const { getByPlaceholderText } = await render(
      <TextField label="Email" value="" onChangeText={onChangeText} placeholder="you@example.com" />,
    );

    fireEvent.changeText(getByPlaceholderText('you@example.com'), 'a@b.c');

    expect(onChangeText).toHaveBeenCalledWith('a@b.c');
  });

  it('shows validation errors', async () => {
    const { getByTestId, getByText } = await render(
      <TextField
        label="Email"
        value="bad"
        onChangeText={() => {}}
        placeholder="you@example.com"
        error="Invalid email"
        testID="email"
      />,
    );

    expect(getByText('Invalid email')).toBeOnTheScreen();
    expect(getByTestId('email')).toHaveProp('accessibilityLabel', 'Email');
    expect(getByTestId('email')).toHaveProp('accessibilityHint', 'Invalid email');
  });
});

describe('Screen', () => {
  it('keeps safe-area content inside a shared keyboard-avoiding layer', async () => {
    const { getByTestId } = await render(
      <Screen>
        <Text>Content</Text>
      </Screen>,
    );

    expect(getByTestId('screen-keyboard-avoiding')).toBeOnTheScreen();
  });
});

describe('Card', () => {
  it('renders children', async () => {
    const { getByText } = await render(
      <Card>
        <Text>Hello</Text>
      </Card>,
    );

    expect(getByText('Hello')).toBeOnTheScreen();
  });
});

describe('ActionRow', () => {
  it('renders shared row content and handles presses', async () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = await render(
      <ActionRow title="Schedule focus" description="Choose a free window" onPress={onPress} />,
    );

    expect(getByText('Choose a free window')).toBeOnTheScreen();
    fireEvent.press(getByRole('button', { name: 'Schedule focus' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not handle presses when disabled', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <ActionRow title="Unavailable" onPress={onPress} disabled />,
    );

    fireEvent.press(getByRole('button', { name: 'Unavailable' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('SheetScreen', () => {
  it('renders a consistent form-sheet hierarchy', async () => {
    const { getByText } = await render(
      <SheetScreen eyebrow="Quick add" title="Start now" description="Or plan it">
        <Text>Sheet body</Text>
      </SheetScreen>,
    );

    expect(getByText('Quick add')).toBeOnTheScreen();
    expect(getByText('Start now')).toBeOnTheScreen();
    expect(getByText('Or plan it')).toBeOnTheScreen();
    expect(getByText('Sheet body')).toBeOnTheScreen();
  });
});

describe('SegmentedControl', () => {
  it('exposes selection state and changes the selected value', async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <SegmentedControl
        options={[
          { value: 'SIMPLE', label: 'Simple' },
          { value: 'POMODORO', label: 'Pomodoro' },
        ]}
        value="SIMPLE"
        onChange={onChange}
        testID="mode"
      />,
    );

    expect(getByTestId('mode-simple').props.accessibilityState).toMatchObject({ checked: true });
    fireEvent.press(getByTestId('mode-pomodoro'));
    expect(onChange).toHaveBeenCalledWith('POMODORO');
  });
});

describe('state views', () => {
  it('renders loading state', async () => {
    const { getByText } = await render(<LoadingView text="Wait" />);

    expect(getByText('Wait')).toBeOnTheScreen();
  });

  it('renders error state with retry', async () => {
    const onRetry = jest.fn();
    const { getByRole, getByText } = await render(
      <ErrorView message="No network" onRetry={onRetry} />,
    );

    expect(getByText('No network')).toBeOnTheScreen();
    expect(getByRole('alert')).toHaveProp('accessibilityLiveRegion', 'polite');
    fireEvent.press(getByText('Try again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders empty state', async () => {
    const { getByText } = await render(<EmptyView title="Nothing here" hint="Add something" />);

    expect(getByText('Nothing here')).toBeOnTheScreen();
    expect(getByText('Add something')).toBeOnTheScreen();
  });
});
