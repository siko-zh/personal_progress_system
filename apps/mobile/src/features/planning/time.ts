import { localTimeOf } from '@/local-data/time';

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

export function planningMinutes(value: string, timezone?: string): number | null {
  const localTime = /^(\d{2}):(\d{2})/.exec(value);
  if (localTime) return Number(localTime[1]) * 60 + Number(localTime[2]);

  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return null;
  if (timezone) return planningMinutes(localTimeOf(instant.getTime(), timezone));
  return instant.getHours() * 60 + instant.getMinutes();
}
