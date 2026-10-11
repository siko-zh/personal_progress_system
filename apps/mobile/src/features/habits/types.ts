export type HabitDto = {
  id: string;
  userId: string;
  goalId: string | null;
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
  goalId?: string;
  areaId?: string;
  measurementType: 'TIME' | 'COUNT' | 'BOOLEAN' | 'OPTIONAL_RESULT';
  frequencyType: 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH';
  frequencyConfig?: string;
  normalTarget?: number;
  minimumTarget?: number;
  targetUnit?: 'MINUTES' | 'HOURS' | 'TASKS' | 'TIMES';
};

export type UpdateHabitPayload = {
  title?: string;
  goalId?: string;
  normalTarget?: number;
  minimumTarget?: number;
  active?: boolean;
};

export type HabitEntryStatus = 'DONE' | 'MINIMUM' | 'SKIPPED';

export type HabitEntryDto = {
  id: string;
  habitId: string;
  userId: string;
  localDate: string;
  status: HabitEntryStatus;
  value: number | null;
  note: string | null;
  skipReason: string | null;
  createdAt: string;
};

export type LogHabitEntryPayload = {
  habitId: string;
  localDate: string;
  status: HabitEntryStatus;
  value?: number;
  note?: string;
  skipReason?: string;
};
