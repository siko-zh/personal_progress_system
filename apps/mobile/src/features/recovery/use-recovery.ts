import { useQuery } from '@tanstack/react-query';

import { withLocalData } from '@/local-data/access';
import { loadRecoveryPlan, loadRecoveryStatus } from './recovery-read-model';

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
    queryFn: (): Promise<RecoveryStatusDto> => withLocalData(loadRecoveryStatus),
  });
}

export function useRecoveryPlan() {
  return useQuery({
    queryKey: ['recovery', 'plan'],
    queryFn: (): Promise<RecoveryPlanDto> => withLocalData(loadRecoveryPlan),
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
