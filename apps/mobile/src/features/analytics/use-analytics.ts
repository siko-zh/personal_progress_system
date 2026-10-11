import { useQuery } from '@tanstack/react-query';

import { localRepositories, withLocalData } from '@/local-data/access';
import { loadPatterns, loadSkipReasonStats, loadWeeklyReport } from './analytics-read-model';
import type { AreaOptionDto, PatternDto, SkipReasonDto, WeeklyReportDto } from './types';

export function useWeeklyReport() {
  return useQuery({
    queryKey: ['analytics', 'weekly'],
    queryFn: (): Promise<WeeklyReportDto> => withLocalData((context) => loadWeeklyReport(context)),
  });
}

export function usePatterns() {
  return useQuery({
    queryKey: ['analytics', 'patterns'],
    queryFn: (): Promise<PatternDto[]> => withLocalData(loadPatterns),
  });
}

export function useSkipReasons() {
  return useQuery({
    queryKey: ['analytics', 'skip-reasons'],
    queryFn: (): Promise<SkipReasonDto[]> => withLocalData(loadSkipReasonStats),
  });
}

export function useAllAreas() {
  return useQuery({
    queryKey: ['areas', 'all'],
    queryFn: async (): Promise<AreaOptionDto[]> => {
      const { planning } = await localRepositories();
      return (await planning.listAreas()).map((area) => ({ id: area.id, title: area.title }));
    },
  });
}
