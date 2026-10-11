import { t } from '@/lib/i18n';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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
