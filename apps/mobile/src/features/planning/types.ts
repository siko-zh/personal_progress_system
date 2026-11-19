import type { TaskDto } from '@/features/today/types';
import type { TrackColorKey } from '@/local-data/track-colors';

export type CalendarFixedBlockDto = {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  recurring: boolean;
};

export type CalendarFreeWindowDto = {
  startTime: string;
  endTime: string;
  durationMinutes: number;
  preferred: boolean;
};

export type CalendarDayDto = {
  date: string;
  fixedCommitments: CalendarFixedBlockDto[];
  scheduledActions: TaskDto[];
  freeWindows: CalendarFreeWindowDto[];
  availableMinutes: number;
  overloaded: boolean;
  /** Ids of actions the user put outside the marked free time (allowed, only noted). */
  outsideFreeTime: string[];
};

export type UnscheduledHabitDto = {
  id: string;
  title: string;
  normalTarget: number | null;
  minimumTarget: number | null;
  targetUnit: string | null;
  priority: string;
  /** Track the habit builds, directly or through its area. */
  goalId: string | null;
};

/** A track's name and palette colour, as shown in its tag. */
export type TrackRefDto = { title: string; color: TrackColorKey };

export type PlanningCalendarDto = {
  from: string;
  to: string;
  timezone: string;
  /** Read-model instant used for a timezone-correct today/now marker. */
  now: string;
  /** At least one active AVAILABLE window exists; proposals need one. */
  hasAvailability: boolean;
  days: CalendarDayDto[];
  /** Name and palette colour of every track by id, for tinting and tagging its work. */
  tracks: Record<string, TrackRefDto>;
  unscheduledTasks: TaskDto[];
  unscheduledHabits: UnscheduledHabitDto[];
};

export type ScheduleActionInput = {
  taskId?: string;
  habitId?: string;
  date: string;
  startTime: string;
  endTime: string;
  targetVersion: 'NORMAL' | 'MINIMUM';
};

/** Put a habit (as a new planned session) or a task on a start time, keeping its length. */
export type PlaceActionInput = {
  taskId?: string;
  habitId?: string;
  date: string;
  startTime: string;
};

/** What the scheduling screen needs for one day: length, free windows, current time. */
export type ScheduleDraftDto = {
  title: string;
  /** The day shown: the requested one, else the task's planned day, else today. */
  date: string;
  today: string;
  /** Planned length; a habit is planned at `version`. */
  minutes: number;
  version: 'NORMAL' | 'MINIMUM';
  /** A time habit's shorter minimum, offered when it differs from `minutes`. */
  minimumMinutes: number | null;
  /** Free time of `date` left after busy time and other plans. */
  windows: { startTime: string; endTime: string }[];
  /** Minute of `date` already passed (0 for a future day). */
  notBefore: number;
  /** A planned task's current start, when it is moved. */
  current: { date: string; startTime: string } | null;
};

export type PlacementOptionDto = {
  kind: 'habit' | 'task';
  id: string;
  title: string;
  minutes: number;
};

export type PlanCandidateDto = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  preferenceFit: number;
  spacingQuality: number;
  reasons: string[];
};

export type PlanProposalDto = {
  id: string;
  habitId: string;
  habitTitle: string | null;
  status: string;
  candidates: PlanCandidateDto[];
  explanation: string;
  warnings: string[];
};

export type PlanSlotOverrideInput = {
  slotId: string;
  date: string;
  startTime: string;
  endTime: string;
};

export type ApplyPlanProposalInput = {
  proposalId: string;
  slotIds: string[];
  slotOverrides: PlanSlotOverrideInput[];
};
