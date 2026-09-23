export type TaskDto = {
  id: string;
  userId: string;
  areaId: string | null;
  title: string;
  description: string | null;
  taskType: 'DEEP_WORK' | 'LIGHT_WORK' | 'ROUTINE';
  estimatedMinutes: number | null;
  minimumMinutes: number | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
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

export type ActiveSessionDto = {
  id: string;
  taskId: string | null;
  startedAt: string;
} | null;

export type DashboardTodayDto = {
  date: string;
  momentum: MomentumBlockDto;
  todayTasks: TaskDto[];
  activeSession: ActiveSessionDto;
  capacity: { level: 'UNKNOWN' | 'HIGH' | 'MEDIUM' | 'LOW'; note: string };
};

export type WorkSessionDto = {
  id: string;
  userId: string;
  taskId: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
  trackingMethod: string;
  resultNote: string | null;
  status: string;
  createdAt: string;
};
