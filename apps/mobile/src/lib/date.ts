import { currentLocaleTag, t } from '@/lib/i18n';

/**
 * A local calendar date (YYYY-MM-DD) for reading: «13 октября», «Вторник,
 * 13 октября», "Tuesday, October 13". Only the first letter is capitalized.
 */
export function formatLocalDate(
  isoDate: string,
  options: { weekday?: 'long' | 'short'; month?: 'long' | 'short' } = {},
): string {
  // Noon UTC formatted in UTC keeps the calendar date whatever the device timezone.
  const text = new Date(`${isoDate}T12:00:00Z`).toLocaleDateString(currentLocaleTag(), {
    ...(options.weekday ? { weekday: options.weekday } : {}),
    day: 'numeric',
    month: options.month ?? 'long',
    timeZone: 'UTC',
  });
  return text.charAt(0).toLocaleUpperCase(currentLocaleTag()) + text.slice(1);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Short weekday name of ISO weekday 1 (Monday) … 7 (Sunday): «пн», "Mon". */
export function isoWeekdayShort(day: number): string {
  // 1 January 2024 was a Monday, so day N of that week is ISO weekday N.
  return new Date(Date.UTC(2024, 0, day)).toLocaleDateString(currentLocaleTag(), {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

/** Short month name of a local calendar date: «окт.», "Oct". */
export function monthShort(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString(currentLocaleTag(), {
    month: 'short',
    timeZone: 'UTC',
  });
}

/** Full month name in lowercase: «октябрь», "October". */
export function monthLong(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString(currentLocaleTag(), {
    month: 'long',
    timeZone: 'UTC',
  });
}

/** Compact local date span: «12–18 октября» or «28 сент. – 4 окт.», "Sep 21 – Sep 27". */
export function formatDateRange(from: string, to: string): string {
  const tag = currentLocaleTag();
  if (tag === 'ru-RU' && from.slice(0, 7) === to.slice(0, 7)) {
    const startDay = Number(from.slice(8, 10));
    const endFormatted = new Date(`${to}T12:00:00Z`).toLocaleDateString(tag, {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
    return `${startDay}–${endFormatted}`;
  }
  return `${formatLocalDate(from, { month: 'short' })} – ${formatLocalDate(to, { month: 'short' })}`;
}

export function weekdayName(isoDate: string): string {
  return t(WEEKDAYS[new Date(`${isoDate}T00:00:00`).getDay()]);
}

export function localDateToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const ISO_WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const ISO_WEEKDAYS_RU = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
];

export function isoWeekdayName(dayOfWeek: number, locale: 'en' | 'ru' = 'en'): string {
  const names = locale === 'ru' ? ISO_WEEKDAYS_RU : ISO_WEEKDAYS;
  return names[dayOfWeek - 1] ?? (locale === 'ru' ? `День ${dayOfWeek}` : `Day ${dayOfWeek}`);
}
