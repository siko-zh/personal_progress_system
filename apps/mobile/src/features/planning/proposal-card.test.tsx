import { act, fireEvent, render, within } from '@testing-library/react-native';

import { useLocaleStore } from '@/store/locale';
import { ProposalCard } from './proposal-card';
import type { PlanProposalDto } from './types';

const proposal: PlanProposalDto = {
  id: 'proposal-1',
  habitId: 'habit-1',
  habitTitle: 'Study Java',
  status: 'PENDING',
  explanation: 'Two valid slots',
  warnings: [],
  candidates: [
    { id: 'slot-1', date: '2026-10-01', startTime: '14:00:00', endTime: '15:00:00', durationMinutes: 60, preferenceFit: 1, spacingQuality: 1, reasons: [] },
    { id: 'slot-2', date: '2026-10-02', startTime: '16:00:00', endTime: '17:00:00', durationMinutes: 60, preferenceFit: 0, spacingQuality: 1, reasons: [] },
  ],
};

describe('ProposalCard', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('edits a slot and applies only the selected candidates', async () => {
    const onApply = jest.fn();
    const { findByTestId, getByTestId } = await render(
      <ProposalCard
        proposal={proposal}
        applying={false}
        rejecting={false}
        onApply={onApply}
        onReject={jest.fn()}
      />,
    );

    await act(async () => {
      fireEvent.press(within(getByTestId('proposal-select-slot-2')).getByText('Selected'));
      fireEvent.press(within(getByTestId('proposal-slot-slot-1')).getByRole('button', { name: 'Edit' }));
    });
    const editor = within(await findByTestId('proposal-editor-slot-1'));
    // Only the start is typed ("1500" → "15:00"); the slot keeps its hour.
    await act(async () => fireEvent.changeText(editor.getByDisplayValue('14:00'), '1500'));
    expect(editor.getByText('60 min · until 16:00')).toBeOnTheScreen();
    fireEvent.press(getByTestId('proposal-apply-selected-proposal-1'));

    expect(onApply).toHaveBeenCalledWith({
      proposalId: 'proposal-1',
      slotIds: ['slot-1'],
      slotOverrides: [{ slotId: 'slot-1', date: '2026-10-01', startTime: '15:00', endTime: '16:00' }],
    });
  });

  it('explains an empty proposal and offers only to close it', async () => {
    const onReject = jest.fn();
    const { getByTestId, getByText, queryByText } = await render(
      <ProposalCard
        proposal={{ ...proposal, candidates: [], warnings: ['No free slots fit the planning horizon'] }}
        applying={false}
        rejecting={false}
        onApply={jest.fn()}
        onReject={onReject}
      />,
    );

    expect(getByText('No free slots fit the planning horizon')).toBeOnTheScreen();
    expect(queryByText(/of 0 selected/)).toBeNull();
    expect(queryByText('Apply selected')).toBeNull();
    expect(queryByText('Apply all')).toBeNull();
    expect(queryByText('Select at least one valid slot.')).toBeNull();
    fireEvent.press(getByTestId('proposal-dismiss-proposal-1'));
    expect(onReject).toHaveBeenCalled();
  });
});
