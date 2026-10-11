import type { LocalArea, LocalGoal, LocalTask } from '@/local-data/planning';
import type { LocalSkipReason } from '@/local-data/tracking';

export type GoalDto = LocalGoal;

export type AreaDto = LocalArea;

export type GoalTaskDto = LocalTask;

export type SkipReasonOption = {
  code: LocalSkipReason;
  label: string;
};
