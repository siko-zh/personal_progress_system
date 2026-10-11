export type TaskDto = {
  id: string;
  userId: string;
  areaId: string | null;
  habitId?: string | null;
  title: string;
  description: string | null;
  taskType: 'DEEP_WORK' | 'LIGHT_WORK' | 'ROUTINE';
  estimatedMinutes: number | null;
  minimumMinutes: number | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  scheduleSource?: 'MANUAL' | 'AI_PROPOSAL' | null;
  status: string;
  priority: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MomentumBlockDto = {
  score: number;
  weekChange: number;
  streak: number;
  trend7d: number;
};

export type TodayHabitDto = {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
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

export type DashboardTodayDto = {
  date: string;
  momentum: MomentumBlockDto;
  todayTasks: TaskDto[];
  todayHabits: TodayHabitDto[];
  activeSession: ActiveSessionDto;
  capacity: { level: 'UNKNOWN' | 'HIGH' | 'MEDIUM' | 'LOW'; note: string };
};

export type WorkSessionDto = {
  id: string;
  userId: string;
  taskId: string | null;
  habitId: string | null;
  title: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
  focusMode: 'SIMPLE' | 'POMODORO';
  plannedMinutes: number | null;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  currentPhase: 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
  phaseStartedAt: string;
  phaseElapsedSeconds: number;
  focusedSeconds: number;
  completedFocusCycles: number;
  pausedAt: string | null;
  trackingMethod: string;
  resultNote: string | null;
  status: string;
  createdAt: string;
};
