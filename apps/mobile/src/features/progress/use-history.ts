import { useQuery } from '@tanstack/react-query';

import { withLocalData } from '@/local-data/access';
import { loadHistory } from './history-read-model';
import { loadHeatmap } from './progress-read-model';

export type HistoryRangeParam = 'THREE_MONTHS' | 'SIX_MONTHS' | 'TWELVE_MONTHS' | 'ALL';

export type AreaHistoryDto = {
  areaId: string | null;
  areaTitle: string | null;
  goalId: string | null;
  goalTitle: string | null;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
};

export type HistoryDto = {
  range: HistoryRangeParam;
  from: string;
  to: string;
  workMinutes: number;
  activeDays: number;
  sessions: number;
  tasksCompleted: number;
  habitsLogged: number;
  resultsRecorded: number;
  byArea: AreaHistoryDto[];
  baseline: { thenAvgMinutes: number; nowAvgMinutes: number };
};

export type HeatmapDayDto = {
  date: string;
  value: number;
  momentumScore: number | null;
  workMinutes: number;
  completedTasks: number;
  completedHabits: number;
  minimumDay: boolean | null;
};

export type HeatmapDto = {
  metric: 'MOMENTUM' | 'WORK_MINUTES';
  from: string;
  to: string;
  days: HeatmapDayDto[];
};

export function useHistory(range: HistoryRangeParam) {
  return useQuery({
    queryKey: ['progress', 'history', range],
    queryFn: () => withLocalData((context) => loadHistory(context, range)),
  });
}

export function useHeatmap() {
  return useQuery({
    queryKey: ['progress', 'heatmap'],
    queryFn: () => withLocalData((context) => loadHeatmap(context, { metric: 'MOMENTUM' })),
  });
}
