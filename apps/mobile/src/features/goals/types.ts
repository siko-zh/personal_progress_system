export type GoalDto = {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  startDate: string | null;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AreaDto = {
  id: string;
  goalId: string;
  title: string;
  description: string | null;
  weight: number;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type GoalTaskDto = {
  id: string;
  areaId: string | null;
  habitId?: string | null;
  title: string;
  status: string;
  estimatedMinutes: number | null;
  minimumMinutes?: number | null;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  completedAt?: string | null;
  skipReason: string | null;
};

export type SkipReasonOption = {
  code: string;
  label: string;
};
