import { fireEvent, render } from '@testing-library/react-native';
import { useState } from 'react';

import { HabitTile } from '@/components/design/habit-tile';
import { useLocaleStore } from '@/store/locale';
import { DurationPicker } from './duration-picker';
import { StepperField } from './stepper-field';
import { TimeField, TimeRangePresets, minutesToTimeString, parseTimeToMinutes } from './time-field';

function ControlledDuration({ initial = '45', optional = false }: { initial?: string; optional?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <DurationPicker
      label="Duration"
      value={value}
      onChangeText={setValue}
      optional={optional}
      presets={[15, 25, 45, 90]}
      testID="dur"
    />
  );
}

function ControlledStepper({ initial = '3' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <StepperField
      label="Days per week"
      value={value}
      onChangeText={setValue}
      min={1}
      max={7}
      presets={[1, 3, 5, 7]}
      testID="step"
    />
  );
}

function ControlledTime({ initial = '18:00', optional = false }: { initial?: string; optional?: boolean }) {
  const [value, setValue] = useState(initial);
  return <TimeField label="Start time" value={value} onChangeText={setValue} optional={optional} testID="time" />;
}

function ControlledRange() {
  const [start, setStart] = useState('18:00');
  const [end, setEnd] = useState('21:00');
  return (
    <>
      <TimeField label="Start" value={start} onChangeText={setStart} compact testID="start" />
      <TimeField label="End" value={end} onChangeText={setEnd} compact testID="end" />
      <TimeRangePresets
        startTime={start}
        endTime={end}
        onSelect={(s, e) => {
          setStart(s);
          setEnd(e);
        }}
        testID="range"
      />
    </>
  );
}

describe('Tactile numeric & time inputs', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('DurationPicker adjusts minutes via +/- steppers, 1-tap presets, clear, and direct input', async () => {
    const { getAllByText, getByTestId } = await render(<ControlledDuration initial="45" optional />);

    await fireEvent.press(getByTestId('dur-plus'));
    expect(getByTestId('dur')).toHaveProp('value', '50');

    await fireEvent.press(getByTestId('dur-minus'));
    expect(getByTestId('dur')).toHaveProp('value', '45');

    await fireEvent.press(getByTestId('dur-preset-90'));
    expect(getByTestId('dur')).toHaveProp('value', '90');
    expect(getAllByText('1h 30m')).toHaveLength(2);

    await fireEvent.changeText(getByTestId('dur'), '37');
    expect(getByTestId('dur')).toHaveProp('value', '37');

    await fireEvent.press(getByTestId('dur-clear'));
    expect(getByTestId('dur')).toHaveProp('value', '');
  });

  it('StepperField clamps to min/max and selects presets', async () => {
    const { getByTestId } = await render(<ControlledStepper initial="7" />);

    await fireEvent.press(getByTestId('step-plus'));
    expect(getByTestId('step')).toHaveProp('value', '7');

    await fireEvent.press(getByTestId('step-minus'));
    expect(getByTestId('step')).toHaveProp('value', '6');

    await fireEvent.press(getByTestId('step-preset-3'));
    expect(getByTestId('step')).toHaveProp('value', '3');
  });

  it('TimeField nudges by 15 minutes and opens inline hour/minute quick picker', async () => {
    expect(parseTimeToMinutes('18:30')).toBe(1110);
    expect(minutesToTimeString(-15)).toBe('23:45');

    const { getByTestId, queryByTestId } = await render(<ControlledTime initial="18:00" optional />);

    await fireEvent.press(getByTestId('time-plus'));
    expect(getByTestId('time')).toHaveProp('value', '18:15');

    await fireEvent.press(getByTestId('time-minus'));
    expect(getByTestId('time')).toHaveProp('value', '18:00');

    expect(queryByTestId('time-drawer')).toBeNull();
    await fireEvent.press(getByTestId('time-picker-toggle'));
    expect(getByTestId('time-drawer')).toBeOnTheScreen();

    await fireEvent.press(getByTestId('time-hour-20'));
    await fireEvent.press(getByTestId('time-minute-30'));
    expect(getByTestId('time')).toHaveProp('value', '20:30');

    await fireEvent.press(getByTestId('time-quick-09:00'));
    expect(getByTestId('time')).toHaveProp('value', '09:00');

    await fireEvent.press(getByTestId('time-clear'));
    expect(getByTestId('time')).toHaveProp('value', '');
  });

  it('TimeRangePresets selects a window in 1 tap and displays live duration', async () => {
    const { getByTestId, getByText } = await render(<ControlledRange />);

    expect(getByText('Interval: 3h')).toBeOnTheScreen();
    await fireEvent.press(getByTestId('range-afternoon'));
    expect(getByTestId('start')).toHaveProp('value', '13:00');
    expect(getByTestId('end')).toHaveProp('value', '17:00');
    expect(getByText('Interval: 4h')).toBeOnTheScreen();
  });

  it('HabitTile exposes a 1-tap check toggle for yes/no habits', async () => {
    const onPress = jest.fn();
    const onToggleDone = jest.fn();
    const { getByTestId } = await render(
      <HabitTile
        name="Vitamins"
        track={{ name: 'Health', color: 'green' }}
        checked={false}
        onPress={onPress}
        onToggleDone={onToggleDone}
        testID="habit-vitamins"
      />,
    );

    await fireEvent.press(getByTestId('habit-vitamins-toggle'));
    expect(onToggleDone).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});
