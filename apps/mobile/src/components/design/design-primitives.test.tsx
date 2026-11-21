import { act, fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import {
  AIProposalCard,
  Chip,
  CompletionMoment,
  CurrentActionCard,
  EmptyState,
  GoalCard,
  HabitRow,
  MomentumCard,
  MomentumLine,
  ProgressRail,
  RecoveryCard,
  SectionHeader,
  SessionTimer,
} from './index';
import { useLocaleStore } from '@/store/locale';

beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

describe('design primitives', () => {
  it('MomentumLine keeps a drop inside the breakdown', async () => {
    const view = await render(
      <MomentumLine score={6} weekChange={-64} streak={0} trend7d={33} details={<Text>Parts</Text>} testID="line" />,
    );

    expect(view.getByTestId('momentum-score')).toHaveTextContent('6');
    expect(view.queryByText(/-64/)).toBeNull();
    await act(async () => fireEvent.press(view.getByTestId('line')));
    expect(view.getByTestId('momentum-line-details')).toHaveTextContent(/7-day average 33 · -64 this week/);
    expect(view.getByText('Parts')).toBeOnTheScreen();
  });

  it('MomentumCard keeps momentum and streak distinct', async () => {
    const { findByText, findByTestId } = await render(
      <MomentumCard score={77} weekChange={7} streak={3} trend7d={71} />,
    );
    expect(await findByText('77')).toBeOnTheScreen();
    expect(await findByText('Momentum')).toBeOnTheScreen();
    expect(await findByTestId('momentum-streak')).toBeOnTheScreen();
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
    expect(await findByTestId('timer-rail')).toBeOnTheScreen();
  });

  it('CompletionMoment communicates contribution without confetti', async () => {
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
