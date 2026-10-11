import { buildProposalAcceptance, createProposalDrafts } from './proposal-draft';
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

describe('proposal drafts', () => {
  it('builds an apply-selected payload with edited slot times', () => {
    const drafts = createProposalDrafts(proposal);
    drafts['slot-1'] = { ...drafts['slot-1'], startTime: '15:00', endTime: '16:00' };
    drafts['slot-2'] = { ...drafts['slot-2'], selected: false };

    expect(buildProposalAcceptance(proposal, drafts, true)).toEqual({
      proposalId: 'proposal-1',
      slotIds: ['slot-1'],
      slotOverrides: [{ slotId: 'slot-1', date: '2026-10-01', startTime: '15:00', endTime: '16:00' }],
    });
  });

  it('rejects empty selections and edits that change proposed duration', () => {
    const none = createProposalDrafts(proposal);
    none['slot-1'].selected = false;
    none['slot-2'].selected = false;
    expect(buildProposalAcceptance(proposal, none, true)).toBeNull();

    const invalid = createProposalDrafts(proposal);
    invalid['slot-1'].endTime = '15:30';
    expect(buildProposalAcceptance(proposal, invalid, false)).toBeNull();
  });
});
