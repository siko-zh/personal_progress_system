import type { TrackColorKey } from '@/local-data/track-colors';

export type TimeAllocationDto = {
  areaId: string | null;
  areaTitle: string | null;
  goalId: string | null;
  goalTitle: string | null;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
  results: number;
};

/** One active track's week (STAT001): effort plus when it was last worked on. */
export type WeeklyTrackDto = {
  goalId: string;
  title: string;
  color: TrackColorKey;
  workMinutes: number;
  sessions: number;
  tasksCompleted: number;
  results: number;
  /** Local date of the last session or completed task in the track, within `trackHistoryDays`. */
  lastWorkDate: string | null;
  /** Local date the track was created; a newer track has simply not been worked on yet. */
  createdOn: string;
};

export type WeeklyRhythmDto = {
  activeDays: number;
  periodDays: number;
  /** Monday–Sunday flags for whether each day of the week had activity (false for future days). */
  activeDayFlags: boolean[];
  scheduledBlocks: number;
  completedBlocks: number;
  missedBlocks: number;
};

export type WeeklyDayTrackBarDto = {
  date: string;
  totalMinutes: number;
  segments: { color: TrackColorKey | null; minutes: number }[];
};

export type WeeklyReportDto = {
  weekNumber: number;
  year: number;
  from: string;
  to: string;
  totals: { workMinutes: number; sessions: number; tasksCompleted: number; habitsLogged: number; results: number };
  previousTotals: { workMinutes: number; sessions: number; tasksCompleted: number; habitsLogged: number; results: number };
  workChangePercent: number | null;
  /** Monday–Sunday focus minutes broken down by track color for the weekly chart. */
  dailyTrackMinutes: WeeklyDayTrackBarDto[];
  byArea: TimeAllocationDto[];
  /** Every active track, most worked first; tracks without work this week stay listed. */
  byTrack: WeeklyTrackDto[];
  /** Effort this week that belongs to no track. */
  untracked: { workMinutes: number; sessions: number };
  /** The local date "N days ago" is counted from, and how far back last work is looked up. */
  today: string;
  trackHistoryDays: number;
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
