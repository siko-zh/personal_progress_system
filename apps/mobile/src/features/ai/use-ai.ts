import { useMutation } from '@tanstack/react-query';

import { apiPost } from '@/api/client';

export type HabitProposalDto = {
  title: string;
  measurementType: 'TIME' | 'COUNT' | 'BOOLEAN' | 'OPTIONAL_RESULT';
  frequencyType: 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH';
  frequencyValue: number | null;
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: 'MINUTES' | 'HOURS' | 'TASKS' | 'TIMES' | null;
  areaId: string | null;
  areaTitle: string | null;
  suggestedAreaTitle: string | null;
  warnings: string[];
};

export function useHabitProposal() {
  return useMutation({
    mutationFn: (text: string) => apiPost<HabitProposalDto>('/ai/habit-proposals', { text }),
  });
}
