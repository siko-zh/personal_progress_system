import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/api/client';
import type { AreaOptionDto, PatternDto, SkipReasonDto, WeeklyReportDto } from './types';

export function useWeeklyReport() {
  return useQuery({
    queryKey: ['analytics', 'weekly'],
    queryFn: () => apiGet<WeeklyReportDto>('/analytics/weekly'),
  });
}

export function usePatterns() {
  return useQuery({
    queryKey: ['analytics', 'patterns'],
    queryFn: () => apiGet<PatternDto[]>('/analytics/patterns'),
  });
}

export function useSkipReasons() {
  return useQuery({
    queryKey: ['analytics', 'skip-reasons'],
    queryFn: () => apiGet<SkipReasonDto[]>('/analytics/skip-reasons'),
  });
}

export function useAllAreas() {
  return useQuery({
    queryKey: ['areas', 'all'],
    queryFn: () => apiGet<AreaOptionDto[]>('/areas'),
  });
}
