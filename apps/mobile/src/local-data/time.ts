/**
 * Calendar arithmetic for the local workspace. Instants are stored as UTC ISO
 * strings; day boundaries always follow the workspace timezone (spec §39).
 */

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timezone: string): Intl.DateTimeFormat {
  let cached = formatterCache.get(timezone);
  if (!cached) {
    cached = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timezone, cached);
  }
  return cached;
}

function zonedParts(timestamp: number, timezone: string): ZonedParts {
  const values: Record<string, string> = {};
  for (const part of formatter(timezone).formatToParts(new Date(timestamp))) {
    values[part.type] = part.value;
  }
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    // Some engines render midnight as "24" with hour12: false.
    hour: Number(values.hour) % 24,
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toTimestamp(instant: string | number): number {
  const timestamp = typeof instant === 'number' ? instant : Date.parse(instant);
  if (!Number.isFinite(timestamp)) throw new Error(`Invalid instant: ${String(instant)}`);
  return timestamp;
}

/** Local calendar date (YYYY-MM-DD) of an instant in the timezone. */
export function localDateOf(instant: string | number, timezone: string): string {
  const parts = zonedParts(toTimestamp(instant), timezone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** Local wall-clock time (HH:mm) of an instant in the timezone. */
export function localTimeOf(instant: string | number, timezone: string): string {
  const parts = zonedParts(toTimestamp(instant), timezone);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

/** Local hour (0..23) of an instant in the timezone. */
export function localHourOf(instant: string | number, timezone: string): number {
  return zonedParts(toTimestamp(instant), timezone).hour;
}

function offsetMinutes(timestamp: number, timezone: string): number {
  const parts = zonedParts(timestamp, timezone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return Math.round((asUtc - Math.floor(timestamp / 1000) * 1000) / 60_000);
}

/**
 * UTC instant of a local date and wall-clock time. Nonexistent DST times move
 * forward with the offset; ambiguous ones resolve to the earlier instant.
 */
export function zonedDateTimeToUtc(date: string, time: string, timezone: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  const firstOffset = offsetMinutes(wallClock, timezone);
  let candidate = wallClock - firstOffset * 60_000;
  const secondOffset = offsetMinutes(candidate, timezone);
  if (secondOffset !== firstOffset) {
    const adjusted = wallClock - secondOffset * 60_000;
    if (offsetMinutes(adjusted, timezone) === secondOffset) {
      candidate = adjusted;
    } else {
      // Nonexistent spring-forward time (including midnight DST): move forward using pre-transition offset.
      candidate = wallClock - Math.min(firstOffset, secondOffset) * 60_000;
    }
  }
  // Ambiguous fall-back time: prefer the earlier instant when it matches the same wall clock.
  const currentOffset = offsetMinutes(candidate, timezone);
  const earlierOffset = offsetMinutes(candidate - 3_600_000, timezone);
  if (earlierOffset > currentOffset) {
    const earlier = wallClock - earlierOffset * 60_000;
    if (offsetMinutes(earlier, timezone) === earlierOffset) {
      candidate = earlier;
    }
  }
  return new Date(candidate).toISOString();
}

/** UTC instant at which the local date starts. */
export function startOfLocalDay(date: string, timezone: string): string {
  return zonedDateTimeToUtc(date, '00:00', timezone);
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86_400_000,
  );
}

/** ISO day of week: Monday = 1 … Sunday = 7. */
export function isoDayOfWeek(date: string): number {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function mondayOf(date: string): string {
  return addDays(date, 1 - isoDayOfWeek(date));
}

/** ISO-8601 week number and week-based year of a date. */
export function isoWeek(date: string): { week: number; year: number } {
  const thursday = addDays(date, 4 - isoDayOfWeek(date));
  const year = Number(thursday.slice(0, 4));
  const week = Math.floor(daysBetween(`${year}-01-01`, thursday) / 7) + 1;
  return { week, year };
}

export function eachDate(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export function minutesOfDay(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export function timeOfDay(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}
