export type HabitDto = {
  id: string;
  userId: string;
  areaId: string | null;
  title: string;
  description: string | null;
  measurementType: 'TIME' | 'COUNT' | 'BOOLEAN' | 'OPTIONAL_RESULT';
  frequencyType: 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH';
  frequencyConfig: string | null;
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: 'MINUTES' | 'HOURS' | 'TASKS' | 'TIMES' | null;
  priority: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateHabitPayload = {
  title: string;
  areaId?: string;
  measurementType: 'TIME';
  frequencyType: 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH';
  frequencyConfig?: string;
  normalTarget: number;
  minimumTarget?: number;
  targetUnit: 'MINUTES';
};

export type UpdateHabitPayload = {
  title?: string;
  normalTarget?: number;
  minimumTarget?: number;
  active?: boolean;
};
