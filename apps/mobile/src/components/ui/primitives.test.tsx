import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Button } from './button';
import { Card } from './card';
import { EmptyView, ErrorView, LoadingView } from './states';
import { TextField } from './text-field';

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
    const { getByText } = await render(
      <TextField
        label="Email"
        value="bad"
        onChangeText={() => {}}
        placeholder="you@example.com"
        error="Invalid email"
      />,
    );

    expect(getByText('Invalid email')).toBeOnTheScreen();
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

describe('state views', () => {
  it('renders loading state', async () => {
    const { getByText } = await render(<LoadingView text="Wait" />);

    expect(getByText('Wait')).toBeOnTheScreen();
  });

  it('renders error state with retry', async () => {
    const onRetry = jest.fn();
    const { getByText } = await render(<ErrorView message="No network" onRetry={onRetry} />);

    expect(getByText('No network')).toBeOnTheScreen();
    fireEvent.press(getByText('Try again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders empty state', async () => {
    const { getByText } = await render(<EmptyView title="Nothing here" hint="Add something" />);

    expect(getByText('Nothing here')).toBeOnTheScreen();
    expect(getByText('Add something')).toBeOnTheScreen();
  });
});
