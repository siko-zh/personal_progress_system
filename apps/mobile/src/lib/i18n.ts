import { useLocaleStore, localeTag } from '@/store/locale';
import { useCallback } from 'react';
import { ru } from './translations';

/** Explicitly translate application copy, never arbitrary rendered text. */
export function t(message: string, ...values: (string | number)[]): string {
  const localized = useLocaleStore.getState().locale === 'ru' ? (ru[message] ?? message) : message;
  return localized.replace(/\{\{(\d+)\}\}/g, (_, index: string) => String(values[Number(index)] ?? ''));
}

export function useTranslation() {
  const locale = useLocaleStore((state) => state.locale);
  return useCallback((message: string, ...values: (string | number)[]) => {
    const localized = locale === 'ru' ? (ru[message] ?? message) : message;
    return localized.replace(/\{\{(\d+)\}\}/g, (_, index: string) => String(values[Number(index)] ?? ''));
  }, [locale]);
}

export function currentLocaleTag(): string {
  return localeTag(useLocaleStore.getState().locale);
}

/** Noun forms: English [one, other], Russian [one, few, many] («1 сессия», «2 сессии», «5 сессий»). */
const pluralNouns = {
  session: { en: ['session', 'sessions'], ru: ['сессия', 'сессии', 'сессий'] },
  task: { en: ['task', 'tasks'], ru: ['задача', 'задачи', 'задач'] },
  habit: { en: ['habit', 'habits'], ru: ['привычка', 'привычки', 'привычек'] },
  result: { en: ['result', 'results'], ru: ['результат', 'результата', 'результатов'] },
  day: { en: ['day', 'days'], ru: ['день', 'дня', 'дней'] },
  activeDay: { en: ['active day', 'active days'], ru: ['активный день', 'активных дня', 'активных дней'] },
  checkIn: { en: ['check-in', 'check-ins'], ru: ['отметка', 'отметки', 'отметок'] },
  block: { en: ['block', 'blocks'], ru: ['блок', 'блока', 'блоков'] },
  tip: { en: ['tip', 'tips'], ru: ['совет', 'совета', 'советов'] },
  time: { en: ['time', 'times'], ru: ['раз', 'раза', 'раз'] },
  freeze: { en: ['freeze', 'freezes'], ru: ['заморозка', 'заморозки', 'заморозок'] },
  weekGenitive: { en: ['week', 'weeks'], ru: ['недели', 'недель', 'недель'] },
  track: { en: ['track', 'tracks'], ru: ['трек', 'трека', 'треков'] },
} as const satisfies Record<string, { en: readonly [string, string]; ru: readonly [string, string, string] }>;

export type PluralNoun = keyof typeof pluralNouns;

/**
 * CLDR plural rules for the two app languages, written out because Hermes
 * does not guarantee `Intl.PluralRules`; counts in the app are whole numbers.
 */
function pluralIndex(count: number, locale: 'en' | 'ru'): number {
  const whole = Math.abs(Math.trunc(count));
  if (locale === 'en') return whole === 1 && Number.isInteger(count) ? 0 : 1;
  if (!Number.isInteger(count)) return 1;
  const lastDigit = whole % 10;
  const lastTwo = whole % 100;
  if (lastDigit === 1 && lastTwo !== 11) return 0;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return 1;
  return 2;
}

/** The noun in the form that agrees with `count`, in the current language. */
export function plural(count: number, noun: PluralNoun): string {
  const locale = useLocaleStore.getState().locale === 'ru' ? 'ru' : 'en';
  return pluralNouns[noun][locale][pluralIndex(count, locale)];
}

/** Minutes as «45 мин», «2 ч», «16 ч 25 мин». */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  if (total < 60) return t("{{0}}m", total);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? t("{{0}}h", hours) : t("{{0}}h {{1}}m", hours, rest);
}

/** «1 сессия», «3 задачи», «12 results». */
export function countOf(count: number, noun: PluralNoun): string {
  return `${count} ${plural(count, noun)}`;
}

const labels: Record<string, [string, string]> = {
  NO_TIME: ['No time', 'Нет времени'], TIRED: ['Tired', 'Усталость'], TOO_HARD: ['Too hard', 'Слишком сложно'],
  DID_NOT_KNOW_WHAT_TO_DO: ['Did not know what to do', 'Не было понятно, что делать'],
  FORGOT: ['Forgot', 'Забылось'], LOW_MOTIVATION: ['Low motivation', 'Мало мотивации'], OTHER: ['Other', 'Другое'],
  LOW_MOMENTUM: ['Low momentum', 'Низкий темп'], BELOW_BASELINE: ['Below your baseline', 'Ниже обычного уровня'],
  SKIPPED_TASKS: ['Skipped tasks', 'Пропущенные задачи'],
  ACTIVE: ['Active', 'Активно'], IN_PROGRESS: ['In progress', 'В работе'], COMPLETED: ['Completed', 'Завершено'],
  ABANDONED: ['Abandoned', 'Отменено'], ARCHIVED: ['Archived', 'В архиве'], TODO: ['To do', 'Предстоит'],
  DONE: ['Done', 'Выполнено'], MINIMUM: ['Minimum', 'Минимум'], SKIPPED: ['Skipped', 'Пропущено'],
  DAILY: ['daily', 'ежедневно'], WEEKLY: ['weekly', 'еженедельно'],
  TIMES_PER_WEEK: ['times per week', 'раз в неделю'], TIMES_PER_MONTH: ['times per month', 'раз в месяц'],
  MINUTES: ['min', 'мин'], HOURS: ['h', 'ч'], TASKS: ['tasks', 'задач'], TIMES: ['×', '×'],
  TIME: ['Time', 'Время'], COUNT: ['Count', 'Количество'], BOOLEAN: ['Done or not', 'Да или нет'], OPTIONAL_RESULT: ['Optional result', 'Необязательный результат'],
  MANUAL: ['Manual', 'Вручную'], ASSISTED: ['Assisted', 'С подсказками'], AUTOMATIC: ['Automatic', 'Автоматический'],
  SUPPORTIVE: ['Supportive', 'Поддерживающий'], DIRECT: ['Direct', 'Прямой'], NEUTRAL: ['Neutral', 'Нейтральный'],
  LOW: ['Low', 'Низкий'], MEDIUM: ['Medium', 'Средний'], HIGH: ['High', 'Высокий'],
  title: ['Title', 'Название'], description: ['Description', 'Описание'], normalTarget: ['Normal target', 'Обычная цель'],
  minimumTarget: ['Minimum target', 'Минимальная цель'], frequencyType: ['Frequency', 'Частота'],
  frequencyConfig: ['Frequency settings', 'Настройки частоты'], measurementType: ['Measurement', 'Способ учёта'],
  targetUnit: ['Unit', 'Единица измерения'], active: ['Active', 'Активна'], priority: ['Priority', 'Приоритет'],
  areaId: ['Area', 'Направление'], goalId: ['Track', 'Трек'],
  preferredTimeWindows: ['Preferred time', 'Предпочтительное время'], avoidTimeWindows: ['Avoid time', 'Исключённое время'],
  other_days: ['other days', 'остальными днями'], other_dayparts: ['other dayparts', 'другими периодами дня'],
  other_weekdays: ['other weekdays', 'остальными днями недели'],
  other_areas: ['other areas', 'другими направлениями'],
  other_tracks: ['other tracks', 'остальными треками'],
  morning: ['Mornings', 'Утром'], afternoon: ['Afternoons', 'Днём'], evening: ['Evenings', 'Вечером'], night: ['Nights', 'Ночью'],
};

export function enumLabel(value: string | null | undefined, fallback?: string): string {
  if (!value) return '—';
  const pair = labels[value];
  if (pair) return pair[useLocaleStore.getState().locale === 'ru' ? 1 : 0];
  return fallback ?? value;
}

export function changeValue(field: string, value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? t('Yes') : t('No');
  if (['frequencyType', 'measurementType', 'targetUnit', 'priority'].includes(field)) return enumLabel(String(value));
  // Titles, descriptions and identifiers retain exactly the proposed value.
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** Only call for application-generated system copy, never for user-authored data. */
/** «на понедельник», «на среду»: the weekday as the object of "на". */
const WEEKDAY_ACCUSATIVE_RU: Record<string, string> = {
  Monday: 'понедельник', Tuesday: 'вторник', Wednesday: 'среду', Thursday: 'четверг',
  Friday: 'пятницу', Saturday: 'субботу', Sunday: 'воскресенье',
};

export function systemMessage(message: string): string {
  if (useLocaleStore.getState().locale !== 'ru') return message;
  if (ru[message]) return t(message);
  const patterns: [RegExp, (...parts: string[]) => string][] = [
    [/^Only (\d+) of (\d+) planned sessions fit the availability$/, (a, b) => `В доступное время помещается сессий: ${a} из ${b}`],
    [/^Down (\d+)% vs last week — a short minimum day can rebuild rhythm\.$/, a => `На ${a}% меньше прошлой недели. Небольшой минимум на день поможет восстановить ритм.`],
    [/^Schedule demanding work on (\w+): historically your best day\.$/, day => `Планируйте сложную работу на ${WEEKDAY_ACCUSATIVE_RU[day] ?? t(day)}: по вашей истории это самый продуктивный день.`],
    [/^Your strongest hours are (.+)–(.+): protect them for deep work\.$/, (a,b) => `Ваше самое продуктивное время — ${a}–${b}. Сохраните его для сосредоточенной работы.`],
    [/^Area '(.+)' was not found; the habit can be created without an area$/, name => `Направление «${name}» не найдено. Привычку можно создать без направления.`],
    [/^Track '(.+)' was not found; the habit can be created without a track$/, name => `Трек «${name}» не найден. Привычку можно создать без трека.`],
    [/^Unknown field: '(.+)'$/, field => `Неизвестное поле: ${enumLabel(field)}`],
    [/^Too big: expected string to have <=(\d+) characters$/, count => `Не более ${count} символов`],
    [/^Field '(.+)' must be a positive number$/, field => `Поле «${enumLabel(field)}» должно быть положительным числом`],
  ];
  for (const [pattern, format] of patterns) {
    const match = message.match(pattern);
    if (match) return format(...match.slice(1));
  }
  return message;
}

const errorLabels: Record<string, string> = {
  ai_unavailable: 'Сервис ИИ временно недоступен. Попробуйте позже.',
  rate_limited: 'Слишком много запросов. Попробуйте немного позже.', conflict: 'Изменения конфликтуют с существующими данными.',
  session_already_active: 'Уже идёт другая сессия.', session_not_active: 'Эта сессия уже завершена.',
  proposal_expired: 'Срок предложения истёк. Создайте новое.', proposal_not_pending: 'Это предложение уже обработано.',
  invalid_timezone: 'Неизвестный часовой пояс.', invalid_proposal: 'Предложение не прошло проверку. Уточните запрос.',
  invalid_task: 'Проверьте параметры задачи и выбранное время.', invalid_habit: 'Проверьте параметры привычки.',
  invalid_availability: 'Проверьте даты и интервалы доступности.', invalid_goal_dates: 'Проверьте даты трека.',
  invalid_session: 'Проверьте параметры сессии.', invalid_entry: 'Проверьте введённые значения.',
  invalid_profile: 'Проверьте настройки профиля.', invalid_schedule_window: 'Проверьте начало и конец интервала.',
  invalid_progress: 'Проверьте выбранный период.', validation_failed: 'Проверьте заполнение полей.',
  invalid_request: 'Не удалось обработать запрос. Проверьте введённые данные.',
};

/** Local-data error codes whose technical message would leak record ids. */
const englishErrorLabels: Record<string, string> = {
  session_already_active: 'Another session is already running.',
  session_not_active: 'This session has already finished.',
  local_entity_not_found: 'This record no longer exists. Refresh the screen.',
};

export function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Request failed';
  if (useLocaleStore.getState().locale !== 'ru') {
    const code = (error as { code?: string } | null)?.code;
    return (code && englishErrorLabels[code]) || message;
  }
  const translated = systemMessage(message);
  if (translated !== message || /[А-Яа-яЁё]/.test(message)) return translated;
  const details = error as { code?: string; status?: number } | null;
  if (details?.code && errorLabels[details.code]) return errorLabels[details.code];
  if (details?.code?.endsWith('_not_found') || details?.status === 404) return 'Запись не найдена. Обновите экран.';
  if (details?.status === 403) return 'Нет доступа к этой записи.';
  if (details?.status === 429) return errorLabels.rate_limited;
  if (/network|fetch/i.test(message)) return 'Нет связи с сервером. Проверьте подключение и повторите.';
  return t('Request failed');
}
