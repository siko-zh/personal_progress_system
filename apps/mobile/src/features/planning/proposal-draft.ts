import type { ApplyPlanProposalInput, PlanCandidateDto, PlanProposalDto } from './types';
import { assertDateOrder } from '@/local-data/planning-validation';

export type ProposalSlotDraft = {
  selected: boolean;
  date: string;
  startTime: string;
  endTime: string;
};

export type ProposalDrafts = Record<string, ProposalSlotDraft>;

export function createProposalDrafts(proposal: PlanProposalDto): ProposalDrafts {
  return Object.fromEntries(proposal.candidates.map((candidate) => [candidate.id, {
    selected: true,
    date: candidate.date,
    startTime: candidate.startTime.slice(0, 5),
    endTime: candidate.endTime.slice(0, 5),
  }]));
}

function minutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function isProposalSlotDraftValid(candidate: PlanCandidateDto, draft: ProposalSlotDraft): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return false;
  try {
    assertDateOrder(draft.date, null);
  } catch {
    return false;
  }
  const start = minutes(draft.startTime);
  const end = minutes(draft.endTime);
  return start !== null && end !== null && end - start === candidate.durationMinutes;
}

export function buildProposalAcceptance(
  proposal: PlanProposalDto,
  drafts: ProposalDrafts,
  selectedOnly: boolean,
): ApplyPlanProposalInput | null {
  const candidates = selectedOnly
    ? proposal.candidates.filter((candidate) => drafts[candidate.id]?.selected)
    : proposal.candidates;
  if (candidates.length === 0) return null;
  if (candidates.some((candidate) => !drafts[candidate.id]
    || !isProposalSlotDraftValid(candidate, drafts[candidate.id]))) return null;

  return {
    proposalId: proposal.id,
    slotIds: candidates.map((candidate) => candidate.id),
    slotOverrides: candidates.map((candidate) => ({
      slotId: candidate.id,
      date: drafts[candidate.id].date,
      startTime: drafts[candidate.id].startTime,
      endTime: drafts[candidate.id].endTime,
    })),
  };
}
