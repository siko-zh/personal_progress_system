import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/api/client';

export type RecoveryStatusDto = {
  active: boolean;
  reasons: string[];
};

export type RecoveryPlanItemDto = {
  habitId: string;
  title: string;
  minutes: number;
};

export type RecoveryPlanDto = {
  totalMinutes: number;
  items: RecoveryPlanItemDto[];
};

export function useRecoveryStatus() {
  return useQuery({
    queryKey: ['recovery', 'status'],
    queryFn: () => apiGet<RecoveryStatusDto>('/recovery/status'),
  });
}

export function useRecoveryPlan() {
  return useQuery({
    queryKey: ['recovery', 'plan'],
    queryFn: () => apiGet<RecoveryPlanDto>('/recovery/plan'),
  });
}

export function humanizeReason(reason: string): string {
  switch (reason) {
    case 'LOW_MOMENTUM':
      return 'Low momentum';
    case 'BELOW_BASELINE':
      return 'Below your baseline';
    case 'SKIPPED_TASKS':
      return 'Skipped tasks';
    default:
      return reason;
  }
}
