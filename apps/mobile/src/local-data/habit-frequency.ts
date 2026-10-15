import type { LocalFrequencyType, LocalHabit } from './planning';
import { addDays, isoDayOfWeek, mondayOf } from './time';

/**
 * How often a habit is meant to happen. Stored in the existing
 * `frequencyType` + `frequencyConfig` columns (no schema change):
 *
 *   DAILY                                   every day
 *   TIMES_PER_WEEK {"times": N}             any N days of the ISO week
 *   TIMES_PER_WEEK {"times": N, "days": []} only on those ISO weekdays (N = days)
 *   WEEKLY                                  once per ISO week
 *   TIMES_PER_MONTH {"times": N}            any N days of the calendar month
 */
export type HabitCadence =
  | { kind: 'DAILY' }
  | { kind: 'WEEKLY_TIMES'; times: number }
  | { kind: 'WEEKDAYS'; days: number[] }
  | { kind: 'MONTHLY_TIMES'; times: number };

type FrequencyConfig = { times?: unknown; days?: unknown };

function parseConfig(config: string | null): FrequencyConfig {
  if (!config) return {};
  try {
    const parsed = JSON.parse(config) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as FrequencyConfig) : {};
  } catch {
    return {};
  }
}

function positiveInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

export function normalizedWeekdays(days: readonly number[]): number[] {
  return [...new Set(days.filter((day) => Number.isInteger(day) && day >= 1 && day <= 7))].sort(
    (left, right) => left - right,
  );
}

export function habitCadence(habit: Pick<LocalHabit, 'frequencyType' | 'frequencyConfig'>): HabitCadence {
  const config = parseConfig(habit.frequencyConfig);
  switch (habit.frequencyType) {
    case 'TIMES_PER_WEEK': {
      const days = Array.isArray(config.days) ? normalizedWeekdays(config.days as number[]) : [];
      if (days.length > 0) return { kind: 'WEEKDAYS', days };
      return { kind: 'WEEKLY_TIMES', times: Math.min(7, positiveInteger(config.times) ?? 3) };
    }
    case 'WEEKLY':
      return { kind: 'WEEKLY_TIMES', times: 1 };
    case 'TIMES_PER_MONTH':
      return { kind: 'MONTHLY_TIMES', times: positiveInteger(config.times) ?? 4 };
    default:
      return { kind: 'DAILY' };
  }
}

export function cadenceFrequency(cadence: HabitCadence): {
  frequencyType: LocalFrequencyType;
  frequencyConfig: string | null;
} {
  switch (cadence.kind) {
    case 'WEEKLY_TIMES':
      return { frequencyType: 'TIMES_PER_WEEK', frequencyConfig: JSON.stringify({ times: cadence.times }) };
    case 'WEEKDAYS': {
      const days = normalizedWeekdays(cadence.days);
      return {
        frequencyType: 'TIMES_PER_WEEK',
        frequencyConfig: JSON.stringify({ times: days.length, days }),
      };
    }
    case 'MONTHLY_TIMES':
      return { frequencyType: 'TIMES_PER_MONTH', frequencyConfig: JSON.stringify({ times: cadence.times }) };
    default:
      return { frequencyType: 'DAILY', frequencyConfig: null };
  }
}

/** ISO weekdays a habit is pinned to, or null when any day works. */
export function pinnedWeekdays(habit: Pick<LocalHabit, 'frequencyType' | 'frequencyConfig'>): number[] | null {
  const cadence = habitCadence(habit);
  return cadence.kind === 'WEEKDAYS' ? cadence.days : null;
}

/**
 * Whether a habit belongs on `date`. Pinned weekdays decide directly; a
 * weekly or monthly quota stays open until enough other days of the period
 * already count. `settledDates` are the local dates with DONE/MINIMUM entries.
 */
export function habitDueOn(
  habit: Pick<LocalHabit, 'frequencyType' | 'frequencyConfig'>,
  date: string,
  settledDates: ReadonlySet<string>,
): boolean {
  const cadence = habitCadence(habit);
  switch (cadence.kind) {
    case 'DAILY':
      return true;
    case 'WEEKDAYS':
      return cadence.days.includes(isoDayOfWeek(date));
    case 'WEEKLY_TIMES': {
      const monday = mondayOf(date);
      let done = 0;
      for (let day = monday; day < date; day = addDays(day, 1)) if (settledDates.has(day)) done += 1;
      return done < cadence.times;
    }
    case 'MONTHLY_TIMES': {
      const monthStart = `${date.slice(0, 8)}01`;
      let done = 0;
      for (let day = monthStart; day < date; day = addDays(day, 1)) if (settledDates.has(day)) done += 1;
      return done < cadence.times;
    }
  }
}
