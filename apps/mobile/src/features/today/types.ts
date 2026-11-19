import type { MomentumBreakdown } from '@/local-data/progress/momentum';
import type { MissedAction } from '@/local-data/missed-actions';
import type { LocalTask } from '@/local-data/planning';
import type { TrackColorKey } from '@/local-data/track-colors';
import type { LocalWorkSession } from '@/local-data/tracking';

export type TaskDto = LocalTask;

export type MomentumBlockDto = {
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
  breakdown: MomentumBreakdown;
};

export type TodayHabitDto = {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
  goalColor: TrackColorKey | null;
  areaId: string | null;
  areaTitle: string | null;
  title: string;
  measurementType: 'TIME' | 'COUNT' | 'BOOLEAN' | 'OPTIONAL_RESULT';
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: string | null;
  todayValue: number;
  entryStatus: 'DONE' | 'MINIMUM' | 'SKIPPED' | null;
  skipReason: string | null;
};

export type ActiveSessionDto = {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  habitId: string | null;
  habitTitle: string | null;
  title?: string | null;
  goalId: string | null;
  goalTitle: string | null;
  plannedMinutes: number | null;
  startedAt: string;
  focusMode?: 'SIMPLE' | 'POMODORO';
  focusMinutes?: number;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  cyclesBeforeLongBreak?: number;
  currentPhase?: 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
  phaseStartedAt?: string;
  phaseElapsedSeconds?: number;
  focusedSeconds?: number;
  completedFocusCycles?: number;
  pausedAt?: string | null;
} | null;

export type TodayGoalDto = {
  id: string;
  title: string;
  color: TrackColorKey;
};

export type MissedTaskDto = MissedAction;

export type DashboardTodayDto = {
  date: string;
  momentum: MomentumBlockDto;
  todayTasks: TaskDto[];
  /** Planned actions whose time passed with no work recorded, newest first. */
  missedTasks: MissedTaskDto[];
  todayHabits: TodayHabitDto[];
  /** Active goals, oldest first: the first one guides an otherwise empty day. */
  activeGoals: TodayGoalDto[];
  /** Name and colour of every track by id: tasks and habits tag themselves the same way. */
  tracks: Record<string, { title: string; color: TrackColorKey }>;
  activeSession: ActiveSessionDto;
  capacity: { level: 'UNKNOWN' | 'HIGH' | 'MEDIUM' | 'LOW'; note: string };
};

export type WorkSessionDto = LocalWorkSession;
