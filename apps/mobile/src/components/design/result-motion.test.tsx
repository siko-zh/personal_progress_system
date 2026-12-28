import { act, fireEvent, render } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import Animated, { getAnimatedStyle } from 'react-native-reanimated';

import { hapticSuccess } from '@/lib/haptics';
import { useLocaleStore } from '@/store/locale';
import { themeForScheme } from '@/theme';
import { CountUp } from './count-up';
import { DayBar } from './day-bar';
import { useGrowStyle, usePopStyle } from './motion';
import { useMotionReduced } from './motion-preference';
import { ParticleBurst } from './particle-burst';

jest.mock('@/lib/haptics', () => ({ hapticSuccess: jest.fn(), hapticCommit: jest.fn() }));

const colors = themeForScheme('light').colors;
const hidden = { includeHiddenElements: true };
const motionOn = () => jest.mocked(useMotionReduced).mockReturnValue(false);

beforeEach(() => {
  useLocaleStore.setState({ locale: 'en' });
  jest.mocked(hapticSuccess).mockClear();
});
afterEach(() => {
  jest.mocked(useMotionReduced).mockReturnValue(true);
  jest.useRealTimers();
});

/** A button per step, so one render can walk through changes of props. */
function Steps<T>({ steps, children }: { steps: T[]; children: (step: T) => React.ReactNode }) {
  const [index, setIndex] = useState(0);
  return (
    <>
      {children(steps[index])}
      <Pressable testID="next" onPress={() => setIndex(index + 1)}><Text>next</Text></Pressable>
    </>
  );
}

describe('CountUp', () => {
  it('shows the final value at once with reduced motion', async () => {
    const view = await render(<CountUp value={64} format={(n) => `${n} pts`} />);
    expect(view.getByText('64 pts')).toBeOnTheScreen();
    expect(view.getByLabelText('64 pts')).toBeOnTheScreen();
  });

  it('counts from zero to the value, spoken as the final one from the start', async () => {
    motionOn();
    jest.useFakeTimers();
    const view = await render(<CountUp value={64} format={String} testID="n" />);
    expect(view.getByTestId('n')).toHaveTextContent('0');
    expect(view.getByLabelText('64')).toBeOnTheScreen();
    await act(async () => { jest.advanceTimersByTime(800); });
    expect(view.getByTestId('n')).toHaveTextContent('64');
  });
});

describe('ParticleBurst', () => {
  it('renders nothing with reduced motion', async () => {
    const view = await render(<ParticleBurst playKey={1} colors={['#000000']} testID="burst" />);
    expect(view.queryByTestId('burst', hidden)).toBeNull();
  });

  it('plays once without taking touches, then unmounts', async () => {
    motionOn();
    jest.useFakeTimers();
    const view = await render(<ParticleBurst playKey={1} colors={['#000000']} testID="burst" />);
    expect(view.getByTestId('burst', hidden).props.pointerEvents).toBe('none');
    await act(async () => { jest.advanceTimersByTime(650); });
    expect(view.queryByTestId('burst', hidden)).toBeNull();
  });
});

describe('DayBar', () => {
  const day = '2026-09-22';
  const salute = (view: Awaited<ReturnType<typeof render>>) => view.queryByTestId('day-bar-salute', hidden);

  it('is hidden when nothing is planned', async () => {
    const view = await render(<DayBar done={0} total={0} complete={false} date={day} />);
    expect(view.queryByTestId('day-bar')).toBeNull();
  });

  it('turns golden only when complete, not merely full', async () => {
    const view = await render(
      <Steps steps={[false, true]}>{(complete) => <DayBar done={1} total={1} complete={complete} date={day} />}</Steps>,
    );
    expect(view.getByTestId('day-bar-fill')).toHaveStyle({ width: '100%', backgroundColor: colors.successFill });
    await fireEvent.press(view.getByTestId('next'));
    expect(view.getByTestId('day-bar-fill')).toHaveStyle({ backgroundColor: colors.accentCta, borderBottomColor: colors.accentCtaEdge });
    // Golden without new work: no salute.
    expect(hapticSuccess).not.toHaveBeenCalled();
  });

  it('salutes once a day, for the last item, when the screen is visible', async () => {
    motionOn();
    const view = await render(
      <Steps
        steps={[
          { done: 1, focused: true },
          { done: 2, focused: false },
          { done: 2, focused: true },
          { done: 1, focused: true },
          { done: 2, focused: true },
        ]}>
        {(step) => <DayBar {...step} total={2} complete={step.done === 2} date={day} />}
      </Steps>,
    );
    const next = () => fireEvent.press(view.getByTestId('next'));
    await next();
    expect(hapticSuccess).not.toHaveBeenCalled();
    expect(salute(view)).toBeNull();
    await next();
    expect(salute(view)).not.toBeNull();
    await next();
    await next();
    expect(hapticSuccess).toHaveBeenCalledTimes(1);
  });

  it('does not salute a day that is already complete on first sight, also after the date changes', async () => {
    motionOn();
    const view = await render(
      <Steps steps={[{ done: 0, date: day }, { done: 2, date: '2026-09-23' }]}>
        {(step) => <DayBar {...step} total={2} complete={step.done === 2} />}
      </Steps>,
    );
    await fireEvent.press(view.getByTestId('next'));
    expect(salute(view)).toBeNull();
    expect(hapticSuccess).not.toHaveBeenCalled();
  });
});

describe('grow and pop styles', () => {
  function Grow() {
    return <Animated.View testID="grow" style={useGrowStyle('x', 100)} />;
  }
  function Pop({ active }: { active: boolean }) {
    return <Animated.View testID="pop" style={usePopStyle(active)} />;
  }

  it('grows from nothing to full size after its delay', async () => {
    motionOn();
    jest.useFakeTimers();
    const view = await render(<Grow />);
    expect(view.getByTestId('grow')).toHaveAnimatedStyle({ transform: [{ scaleX: 0 }] });
    await act(async () => { jest.advanceTimersByTime(1500); });
    expect(view.getByTestId('grow')).toHaveAnimatedStyle({ transform: [{ scaleX: 1 }] });
  });

  it('pops only when it turns on, and returns to rest', async () => {
    motionOn();
    jest.useFakeTimers();
    const view = await render(<Steps steps={[false, true]}>{(active) => <Pop active={active} />}</Steps>);
    const scale = () => getAnimatedStyle(view.getByTestId('pop') as never).transform as { scale: number }[];
    expect(scale()[0].scale).toBe(1);
    await fireEvent.press(view.getByTestId('next'));
    await act(async () => { jest.advanceTimersByTime(48); });
    expect(scale()[0].scale).not.toBe(1);
    await act(async () => { jest.advanceTimersByTime(1500); });
    expect(scale()[0].scale).toBeCloseTo(1, 2);
  });
});
