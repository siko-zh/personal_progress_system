export type TimeAllocationDto = {
  areaId: string | null;
  areaTitle: string | null;
  goalId: string | null;
  goalTitle: string | null;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
};

export type WeeklyRhythmDto = {
  activeDays: number;
  periodDays: number;
  scheduledBlocks: number;
  completedBlocks: number;
  missedBlocks: number;
};

export type WeeklyReportDto = {
  weekNumber: number;
  year: number;
  from: string;
  to: string;
  totals: { workMinutes: number; sessions: number; tasksCompleted: number; habitsLogged: number };
  previousTotals: { workMinutes: number; sessions: number; tasksCompleted: number; habitsLogged: number };
  workChangePercent: number | null;
  byArea: TimeAllocationDto[];
  bestDay: { date: string; workMinutes: number } | null;
  bestTime: { startTime: string; endTime: string; workMinutes: number } | null;
  rhythm: WeeklyRhythmDto;
  realResults: string[];
  patterns: unknown[];
  baseline: { periodDays: number; activeDays: number; avgDailyMinutes: number; totalMinutes: number };
  recommendations: string[];
};

export type PatternDto = {
  metric: string;
  condition: string;
  comparison: string;
  observations: number;
  periodDays: number;
  differencePercent: number;
  interpretation: string;
};

export type SkipReasonDto = {
  reason: string;
  label: string;
  count: number;
};

export type AreaOptionDto = {
  id: string;
  title: string;
};
