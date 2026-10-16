import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { createPlanProposals } from './planning-read-model';
import { PlanProposalCard } from './proposal-card';
import type { PlanProposalDto } from './types';

async function press(screen: Awaited<ReturnType<typeof renderWithClient>>, testID: string) {
  const target = await screen.findByTestId(testID);
  await act(async () => fireEvent.press(target));
}

describe('PlanProposalCard', () => {
  let data: TestLocalData;

  beforeEach(async () => {
    useLocaleStore.setState({ locale: 'en' });
    // Monday 21 September 2026, 06:00 UTC.
    data = await setupTestLocalData({ now: '2026-09-21T06:00:00.000Z' });
    const { planning } = data.repositories;
    await planning.createAvailabilityRule({ dayOfWeek: 1, startTime: '09:00', endTime: '12:00', kind: 'AVAILABLE' });
    data.useIds('habit-java', 'habit-read');
    await planning.createHabit({ title: 'Java', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 60, targetUnit: 'MINUTES' });
    await planning.createHabit({ title: 'Read', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 30, targetUnit: 'MINUTES' });
  });

  it('applies the picked and moved slots of every habit with one button', async () => {
    const proposals = await createPlanProposals(data, { habitIds: ['habit-java', 'habit-read'], date: '2026-09-21', horizonDays: 1 });
    const [java, read] = proposals;
    const onClose = jest.fn();
    const screen = await renderWithClient(<PlanProposalCard proposals={proposals} onClose={onClose} />);

    expect(await screen.findByText('2 of 2 selected')).toBeOnTheScreen();
    await press(screen, `proposal-select-${read.candidates[0].id}`);
    await press(screen, `proposal-edit-${java.candidates[0].id}`);
    // Only the start is typed ("1100" → "11:00"); the slot keeps its hour.
    await act(async () => fireEvent.changeText(screen.getByTestId(`proposal-start-${java.candidates[0].id}`), '1100'));
    expect(screen.getByText('60 min · until 12:00')).toBeOnTheScreen();
    expect(screen.getByTestId('proposal-apply')).toHaveTextContent('Apply (1)');
    await press(screen, 'proposal-apply');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await data.repositories.planning.listTasks()).toEqual([
      expect.objectContaining({ habitId: 'habit-java', scheduledStart: '2026-09-21T11:00:00.000Z', scheduledEnd: '2026-09-21T12:00:00.000Z' }),
    ]);
  });

  it('explains when nothing fits and offers only to close', async () => {
    data.useIds('habit-long');
    await data.repositories.planning.createHabit({ title: 'Long', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 600, targetUnit: 'MINUTES' });
    const proposals: PlanProposalDto[] = await createPlanProposals(data, { habitIds: ['habit-long'], date: '2026-09-21', horizonDays: 1 });
    const onClose = jest.fn();
    const screen = await renderWithClient(<PlanProposalCard proposals={proposals} onClose={onClose} />);

    expect(await screen.findByText('No free slots fit the planning horizon')).toBeOnTheScreen();
    expect(screen.queryByTestId('proposal-apply')).toBeNull();
    expect(screen.queryByText(/of 0 selected/)).toBeNull();
    await press(screen, 'proposal-reject');
    expect(onClose).toHaveBeenCalled();
  });
});
