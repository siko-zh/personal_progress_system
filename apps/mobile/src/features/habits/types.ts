import type { LocalHabit } from '@/local-data/planning';
import type { LocalHabitEntry, LocalHabitEntryStatus, LocalSkipReason } from '@/local-data/tracking';

export type HabitDto = LocalHabit;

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

export type HabitEntryStatus = LocalHabitEntryStatus;

export type HabitEntryDto = LocalHabitEntry;

export type LogHabitEntryPayload = {
  habitId: string;
  /** Defaults to today in the workspace timezone. */
  localDate?: string;
  status: HabitEntryStatus;
  value?: number;
  note?: string;
  skipReason?: LocalSkipReason;
};
