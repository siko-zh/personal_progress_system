import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/api/client';

export type MomentumDetailDto = {
  date: string;
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
  trend14d: number;
  trend30d: number;
  breakdown: {
    workScore: number;
    goalScore: number;
    consistencyScore: number;
    recoveryScore: number;
  };
  minimumDayMaintained: boolean;
  algorithmVersion: string;
};

export function useMomentum() {
  return useQuery({
    queryKey: ['progress', 'momentum'],
    queryFn: () => apiGet<MomentumDetailDto>('/progress/momentum'),
  });
}

export type MomentumBand = 'low' | 'medium' | 'high';

export function momentumBand(score: number): MomentumBand {
  if (score >= 70) return 'high';
  if (score >= 40) return 'medium';
  return 'low';
}
