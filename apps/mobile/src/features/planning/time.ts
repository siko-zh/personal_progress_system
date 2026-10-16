import { localTimeOf, minutesOfDay, timeOfDay } from '@/local-data/time';

export function formatPlanningTime(value: string, locale: string, timezone?: string): string {
  const localTime = /^(\d{2}):(\d{2})/.exec(value);
  if (localTime) return `${localTime[1]}:${localTime[2]}`;

  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  if (timezone) return localTimeOf(instant.getTime(), timezone);
  return instant.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Vertical layout of the Calendar day axis. Hour labels sit centred on their
 * line, so the axis keeps `inset` above the first hour and below the last one;
 * without it the axis clips half of both labels.
 */
export const DAY_AXIS = Object.freeze({ hourHeight: 72, inset: 14, labelOffset: 8 });

/** Distance from the top of the axis to a local minute of the day. */
export function dayAxisTop(minutes: number, startHour: number): number {
  return DAY_AXIS.inset + ((minutes - startHour * 60) / 60) * DAY_AXIS.hourHeight;
}

export function dayAxisHeight(startHour: number, endHour: number): number {
  return (endHour - startHour) * DAY_AXIS.hourHeight + DAY_AXIS.inset * 2;
}

/**
 * The earliest start in each free window that fits `minutes`, not before
 * `notBefore` (rounded up to 5 minutes): ["18:30", "20:00"].
 */
export function fittingStarts(windows: readonly { startTime: string; endTime: string }[], minutes: number, notBefore = 0): string[] {
  const earliest = Math.ceil(notBefore / 5) * 5;
  return windows.flatMap((window) => {
    const start = Math.max(minutesOfDay(window.startTime), earliest);
    return start + minutes <= minutesOfDay(window.endTime) ? [timeOfDay(start)] : [];
  });
}

/** Placement on the axis snaps to quarter hours. */
export const PLACE_STEP_MINUTES = 15;

/**
 * The quarter-hour a tap at `y` points to, kept inside the axis so the last
 * quarter still has room: 18:07 → 18:00, a tap above 08:00 → 08:00.
 */
export function axisMinuteAt(y: number, startHour: number, endHour: number): number {
  const minutes = startHour * 60 + ((y - DAY_AXIS.inset) / DAY_AXIS.hourHeight) * 60;
  const snapped = Math.floor(minutes / PLACE_STEP_MINUTES) * PLACE_STEP_MINUTES;
  return Math.min(Math.max(snapped, startHour * 60), endHour * 60 - PLACE_STEP_MINUTES);
}

export function planningMinutes(value: string, timezone?: string): number | null {
  const localTime = /^(\d{2}):(\d{2})/.exec(value);
  if (localTime) return Number(localTime[1]) * 60 + Number(localTime[2]);

  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return null;
  if (timezone) return planningMinutes(localTimeOf(instant.getTime(), timezone));
  return instant.getHours() * 60 + instant.getMinutes();
}
