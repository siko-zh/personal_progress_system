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

export function planningMinutes(value: string, timezone?: string): number | null {
  const localTime = /^(\d{2}):(\d{2})/.exec(value);
  if (localTime) return Number(localTime[1]) * 60 + Number(localTime[2]);

  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return null;
  if (timezone) return planningMinutes(localTimeOf(instant.getTime(), timezone));
  return instant.getHours() * 60 + instant.getMinutes();
}
