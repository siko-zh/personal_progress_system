import type { LocalTask } from '@/local-data/planning';
import type { TrackColorKey } from '@/local-data/track-colors';
import { taskScheduledEnd } from '@/local-data/planning-engine';
import { localDateOf, localTimeOf } from '@/local-data/time';
import type { LocalHabitEntry } from '@/local-data/tracking';
import type { PlanItemDto, PlanItemState } from './types';

const MINUTE = 60_000;

/**
 * Today's time-ordered plan: every task starting today, including the task a
 * habit was placed in time as. Missed and skipped work is not part of it.
 */
export function buildDayPlan(input: {
  tasks: readonly LocalTask[];
  entries: readonly LocalHabitEntry[];
  tracks: Record<string, { title: string; color: TrackColorKey }>;
  habitMinimums: ReadonlyMap<string, number | null>;
  missedIds: ReadonlySet<string>;
  today: string;
  timezone: string;
}): PlanItemDto[] {
  const entryByHabit = new Map(input.entries.map((entry) => [entry.habitId, entry]));
  const items: PlanItemDto[] = [];
  for (const task of input.tasks) {
    if (task.scheduledStart === null) continue;
    if (localDateOf(task.scheduledStart, input.timezone) !== input.today) continue;
    if (input.missedIds.has(task.id) || task.status === 'SKIPPED') continue;
    const entry = task.habitId ? entryByHabit.get(task.habitId) : undefined;
    if (entry?.status === 'SKIPPED' && task.status !== 'COMPLETED') continue;
    const state: PlanItemState =
      task.status === 'COMPLETED' || entry?.status === 'DONE'
        ? 'done'
        : entry?.status === 'MINIMUM'
          ? 'minimum'
          : 'open';
    const startMs = Date.parse(task.scheduledStart);
    const endsAt = taskScheduledEnd(task);
    const track = task.goalId ? input.tracks[task.goalId] : undefined;
    items.push({
      taskId: task.id,
      habitId: task.habitId,
      title: task.title,
      startsAt: task.scheduledStart,
      endsAt,
      startLabel: localTimeOf(task.scheduledStart, input.timezone),
      endLabel: localTimeOf(endsAt, input.timezone),
      state,
      trackTitle: track?.title ?? null,
      trackColor: track?.color ?? null,
      minutes: task.habitId ? Math.round((Date.parse(endsAt) - startMs) / MINUTE) : null,
      minimumMinutes: task.habitId
        ? (task.minimumMinutes ?? input.habitMinimums.get(task.habitId) ?? null)
        : null,
    });
  }
  return items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** A kept minimum counts as settled for the day, like a done item. */
export function planProgress(plan: readonly PlanItemDto[]): { planDone: number; planTotal: number } {
  return { planDone: plan.filter((item) => item.state !== 'open').length, planTotal: plan.length };
}

export type NowChoice<Item extends PlanItemDto, Task, Habit> =
  | { kind: 'session' }
  | { kind: 'recovery'; habit: Habit }
  | { kind: 'now'; item: Item }
  | { kind: 'next'; item: Item; minutes: number }
  | { kind: 'anytime'; task: Task }
  | { kind: 'habit'; habit: Habit }
  | null;

/** The open plan item running at `nowMs` (start inclusive, end exclusive), else the next one starting later. */
export function pickPlanFocus<Item extends PlanItemDto>(
  plan: readonly Item[],
  nowMs: number,
): { kind: 'now'; item: Item } | { kind: 'next'; item: Item; minutes: number } | null {
  const open = plan.filter((item) => item.state === 'open');
  const running = open.find((item) => Date.parse(item.startsAt) <= nowMs && nowMs < Date.parse(item.endsAt));
  if (running) return { kind: 'now', item: running };
  const next = open.find((item) => Date.parse(item.startsAt) > nowMs);
  if (!next) return null;
  return {
    kind: 'next',
    item: next,
    minutes: Math.max(1, Math.ceil((Date.parse(next.startsAt) - nowMs) / MINUTE)),
  };
}

/** Running session, then a recovery step, then the plan by the clock, then work without a time. */
export function chooseNow<Item extends PlanItemDto, Task, Habit>(input: {
  hasSession: boolean;
  recoveryHabit: Habit | null;
  plan: readonly Item[];
  nowMs: number;
  anytimeTask: Task | null;
  openHabit: Habit | null;
}): NowChoice<Item, Task, Habit> {
  if (input.hasSession) return { kind: 'session' };
  if (input.recoveryHabit) return { kind: 'recovery', habit: input.recoveryHabit };
  const focus = pickPlanFocus(input.plan, input.nowMs);
  if (focus) return focus;
  if (input.anytimeTask) return { kind: 'anytime', task: input.anytimeTask };
  if (input.openHabit) return { kind: 'habit', habit: input.openHabit };
  return null;
}
