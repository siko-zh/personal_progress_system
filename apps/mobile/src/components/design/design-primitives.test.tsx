import { act, fireEvent, render } from '@testing-library/react-native';

import { Button } from '@/components/ui/button';
import { StyleSheet, Text } from 'react-native';

import {
  AIProposalCard,
  Chip,
  CompletionMoment,
  CurrentActionCard,
  EmptyState,
  GoalCard,
  HabitRow,
  MomentumCard,
  ProgressRail,
  RecoveryCard,
  SectionHeader,
  SessionTimer,
} from './index';
import { meterSegmentColor } from './momentum-card';
import { useLocaleStore } from '@/store/locale';

beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

describe('design primitives', () => {
  it('MomentumCard shows band, week change and active days, with no streak', async () => {
    const view = await render(
      <MomentumCard score={64} weekChange={6} activeDays={5} details={<Text>Parts</Text>} testID="card" />,
    );
    expect(view.getByTestId('momentum-score')).toHaveTextContent('64');
    expect(view.getByText('Steady pace')).toBeOnTheScreen();
    expect(view.getByTestId('momentum-week-change')).toHaveTextContent('+6 this week');
    expect(view.getByTestId('momentum-active-days')).toHaveTextContent('· 5 of 7 active days');
    expect(view.queryByText(/streak/i)).toBeNull();
    expect(view.queryByTestId('momentum-streak')).toBeNull();
    expect(view.getByTestId('card').props.accessibilityLabel).toBe(
      'Momentum 64 out of 100, Steady pace, +6 this week, 5 of 7 active days',
    );
    expect(view.queryByText('Parts')).toBeNull();
    await act(async () => fireEvent.press(view.getByTestId('card')));
    expect(view.getByText('Parts')).toBeOnTheScreen();
  });

  it('MomentumCard colors the score by band', async () => {
    const colorOf = async (score: number) => {
      const view = await render(<MomentumCard score={score} weekChange={0} activeDays={1} />);
      const style = StyleSheet.flatten(view.getByTestId('momentum-score').props.style);
      await view.unmount();
      return style.color;
    };
    const low = await colorOf(39);
    const medium = await colorOf(40);
    const high = await colorOf(70);
    expect(new Set([low, medium, high]).size).toBe(3);
    expect(await colorOf(69)).toBe(medium);
  });

  it('MomentumCard fills ten segments of ten points, the last one partly', async () => {
    const view = await render(<MomentumCard score={64} weekChange={0} activeDays={1} />);
    for (let i = 0; i < 6; i += 1) {
      expect(view.getByTestId(`momentum-segment-fill-${i}`)).toHaveStyle({ width: '100%' });
    }
    expect(view.getByTestId('momentum-segment-fill-6')).toHaveStyle({ width: '40%' });
    expect(view.queryByTestId('momentum-segment-fill-7')).toBeNull();
    expect(view.getByText('40')).toBeOnTheScreen();
    expect(view.getByText('70')).toBeOnTheScreen();
    expect(meterSegmentColor(3)).toBe('meterLow');
    expect(meterSegmentColor(4)).toBe('meterMedium');
    expect(meterSegmentColor(6)).toBe('meterMedium');
    expect(meterSegmentColor(7)).toBe('meterHigh');
  });

  it('MomentumCard shows a drop quietly, nothing for no change, and a dormant state at zero', async () => {
    const down = await render(<MomentumCard score={50} weekChange={-4} activeDays={2} />);
    expect(down.getByTestId('momentum-week-change')).toHaveTextContent('-4 this week');
    expect(StyleSheet.flatten(down.getByTestId('momentum-week-change').props.style).color).not.toBe(
      StyleSheet.flatten(down.getByTestId('momentum-score').props.style).color,
    );
    await down.unmount();
    const flat = await render(<MomentumCard score={50} weekChange={0} activeDays={2} />);
    expect(flat.queryByTestId('momentum-week-change')).toBeNull();
    await flat.unmount();
    const dormant = await render(<MomentumCard score={0} weekChange={0} activeDays={0} />);
    expect(dormant.queryByTestId('momentum-score')).toBeNull();
    expect(dormant.getByText('Ready to move')).toBeOnTheScreen();
  });

  it('MomentumCard shows today by track only when something is planned', async () => {
    const withTracks = await render(
      <MomentumCard score={50} weekChange={0} activeDays={2} tracks={[{ key: 'a', name: 'Java', color: 'teal', minutes: 60 }]} />,
    );
    expect(withTracks.getByTestId('today-track-breakdown')).toBeOnTheScreen();
    await withTracks.unmount();
    const without = await render(<MomentumCard score={50} weekChange={0} activeDays={2} />);
    expect(without.queryByTestId('today-track-breakdown')).toBeNull();
  });

  it('GoalCard shows rail and built-through chips', async () => {
    const { findByText, findByTestId } = await render(
      <GoalCard
        title="Junior Java Backend Developer"
        ratio={0.38}
        effortLabel="192 / 500 min"
        builtThrough={['Study Spring Boot']}
        testID="goal"
      />,
    );
    expect(await findByText('192 / 500 min')).toBeOnTheScreen();
    expect(await findByText('Built through')).toBeOnTheScreen();
    expect(await findByTestId('goal-rail')).toBeOnTheScreen();
  });

  it('HabitRow renders settled status chip', async () => {
    const { findByText } = await render(
      <HabitRow title="Study" status="done" statusLabel="Done today" progressLabel="60 / 60 min" />,
    );
    expect(await findByText('Done today')).toBeOnTheScreen();
    expect(await findByText('60 / 60 min')).toBeOnTheScreen();
  });

  it('CurrentActionCard exposes one primary action', async () => {
    const { findByTestId } = await render(
      <CurrentActionCard
        title="Study Spring Boot"
        eyebrow="Now"
        action={{ title: 'Start', onPress: () => undefined, testID: 'cta' }}
        testID="action"
      />,
    );
    expect(await findByTestId('cta')).toBeOnTheScreen();
    expect(await findByTestId('action')).toBeOnTheScreen();
  });

  it('SessionTimer shows elapsed, planned and context', async () => {
    const { findByText, findByTestId } = await render(
      <SessionTimer
        elapsedLabel="00:37:24"
        targetTitle="Study Spring Boot"
        goalTitle="Junior Java Backend Developer"
        plannedMinutes={60}
        ratio={0.6}
        testID="timer"
      />,
    );
    expect(await findByText('00:37:24')).toBeOnTheScreen();
    expect(await findByText('Planned · 60 min')).toBeOnTheScreen();
    expect(await findByText('Builds toward Junior Java Backend Developer')).toBeOnTheScreen();
    expect(await findByTestId('timer-ring')).toHaveProp('accessibilityValue', { min: 0, max: 100, now: 60 });
    expect(await findByTestId('timer-ring')).toHaveProp('accessibilityLabel', 'Progress');
  });

  it('CompletionMoment shows the duration, track and contribution', async () => {
    const { findByText, findByTestId } = await render(
      <CompletionMoment
        durationLabel="37 min"
        targetTitle="Study Spring Boot"
        goalTitle="Junior Java Backend Developer"
        contributionLines={['Momentum 77 → 81']}
        testID="done"
      />,
    );
    expect(await findByText('37 min')).toBeOnTheScreen();
    expect(await findByText('Track')).toBeOnTheScreen();
    expect(await findByText('Momentum 77 → 81')).toBeOnTheScreen();
    expect(await findByTestId('done')).toBeOnTheScreen();
  });

  it('CompletionMoment keeps the action usable without a weekly report', async () => {
    const onDone = jest.fn();
    const { getByTestId, queryByTestId } = await render(
      <CompletionMoment durationLabel="37 min" targetTitle="Study" testID="done">
        <Button title="Back" onPress={onDone} testID="done-button" />
      </CompletionMoment>,
    );
    fireEvent.press(getByTestId('done-button'));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(queryByTestId('done-week')).toBeNull();
    expect(queryByTestId('done-days')).toBeNull();
  });

  it('RecoveryCard lowers pressure and keeps history safe', async () => {
    const { findByText } = await render(
      <RecoveryCard
        reasons={['Low momentum']}
        steps={[{ id: '1', title: 'Study', minutes: 20 }]}
        totalMinutes={20}
      />,
    );
    expect(await findByText('Recovery')).toBeOnTheScreen();
    expect(await findByText(/history stays intact/)).toBeOnTheScreen();
  });

  it('AIProposalCard requires explicit confirmation', async () => {
    const { findByText } = await render(
      <AIProposalCard
        title="Study Spring Boot"
        fields={[{ label: 'Normal', value: '60 min' }]}
        reason="From your availability."
        confirmAction={<Chip label="Confirm" testID="confirm" />}
      />,
    );
    expect(await findByText('Proposal · you confirm')).toBeOnTheScreen();
    expect(await findByText('AI')).toBeOnTheScreen();
    expect(await findByText('Confirm')).toBeOnTheScreen();
  });

  it('EmptyState is an invitation', async () => {
    const { findByText } = await render(
      <EmptyState headline="Build what you want to become." body="Create a goal." />,
    );
    expect(await findByText('Build what you want to become.')).toBeOnTheScreen();
  });

  it('ProgressRail reports progress semantics', async () => {
    const { getByTestId } = await render(<ProgressRail ratio={0.5} testID="rail" />);
    expect(getByTestId('rail').props.accessibilityValue.now).toBe(50);
  });

  it('SectionHeader renders quiet title', async () => {
    const { findByText } = await render(<SectionHeader title="Habits" />);
    expect(await findByText('Habits')).toBeOnTheScreen();
  });

  it('SectionHeader shows a counter on the right', async () => {
    const { getByText } = await render(<SectionHeader title="Habits" meta="2 of 5 done" />);
    expect(getByText('2 of 5 done')).toBeOnTheScreen();
  });

  it('SectionHeader link replaces the counter and is pressable', async () => {
    const onPress = jest.fn();
    const { getByText, queryByText } = await render(
      <SectionHeader title="Habits" meta="ignored" action={{ label: 'All', onPress }} />,
    );
    fireEvent.press(getByText('All'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(queryByText('ignored')).toBeNull();
  });

  it('interactive chips keep an accessible touch target', async () => {
    const { getByRole } = await render(<Chip label="Start" onPress={() => {}} />);

    expect(getByRole('button', { name: 'Start' })).toHaveStyle({ minHeight: 48 });
  });
});
