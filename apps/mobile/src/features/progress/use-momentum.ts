import { useQuery } from '@tanstack/react-query';

import { withLocalData } from '@/local-data/access';
import type { MomentumBreakdown } from '@/local-data/progress/momentum';
import { loadMomentumDetail } from './progress-read-model';

export type MomentumDetailDto = {
  date: string;
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
  trend14d: number;
  trend30d: number;
  breakdown: MomentumBreakdown;
  minimumDayMaintained: boolean;
  algorithmVersion: string;
};

export function useMomentum() {
  return useQuery({
    queryKey: ['progress', 'momentum'],
    queryFn: () => withLocalData(loadMomentumDetail),
  });
}

export type MomentumBand = 'low' | 'medium' | 'high';

export function momentumBand(score: number): MomentumBand {
  if (score >= 70) return 'high';
  if (score >= 40) return 'medium';
  return 'low';
}
