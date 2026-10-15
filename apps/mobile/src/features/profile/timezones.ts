import { localDateOf, localTimeOf } from '@/local-data/time';

/**
 * Zones people pick most often, with Russian city names; Intl has no city
 * names for time zones. Both spellings of renamed zones are listed because
 * devices canonicalize them differently.
 */
const CITY_RU: Record<string, string> = {
  'Europe/Kaliningrad': 'Калининград',
  'Europe/Moscow': 'Москва',
  'Europe/Samara': 'Самара',
  'Europe/Volgograd': 'Волгоград',
  'Asia/Yekaterinburg': 'Екатеринбург',
  'Asia/Omsk': 'Омск',
  'Asia/Novosibirsk': 'Новосибирск',
  'Asia/Krasnoyarsk': 'Красноярск',
  'Asia/Irkutsk': 'Иркутск',
  'Asia/Yakutsk': 'Якутск',
  'Asia/Vladivostok': 'Владивосток',
  'Asia/Magadan': 'Магадан',
  'Asia/Kamchatka': 'Петропавловск-Камчатский',
  'Asia/Almaty': 'Алматы',
  'Asia/Qostanay': 'Костанай',
  'Asia/Qyzylorda': 'Кызылорда',
  'Asia/Aqtobe': 'Актобе',
  'Asia/Aqtau': 'Актау',
  'Asia/Atyrau': 'Атырау',
  'Asia/Oral': 'Уральск',
  'Asia/Tashkent': 'Ташкент',
  'Asia/Samarkand': 'Самарканд',
  'Asia/Bishkek': 'Бишкек',
  'Asia/Dushanbe': 'Душанбе',
  'Asia/Ashgabat': 'Ашхабад',
  'Europe/Minsk': 'Минск',
  'Europe/Kyiv': 'Киев',
  'Europe/Kiev': 'Киев',
  'Europe/Chisinau': 'Кишинёв',
  'Asia/Tbilisi': 'Тбилиси',
  'Asia/Yerevan': 'Ереван',
  'Asia/Baku': 'Баку',
  'Europe/Riga': 'Рига',
  'Europe/Vilnius': 'Вильнюс',
  'Europe/Tallinn': 'Таллин',
  'Europe/Helsinki': 'Хельсинки',
  'Europe/Warsaw': 'Варшава',
  'Europe/Prague': 'Прага',
  'Europe/Berlin': 'Берлин',
  'Europe/Vienna': 'Вена',
  'Europe/Rome': 'Рим',
  'Europe/Madrid': 'Мадрид',
  'Europe/Paris': 'Париж',
  'Europe/Amsterdam': 'Амстердам',
  'Europe/London': 'Лондон',
  'Europe/Istanbul': 'Стамбул',
  'Asia/Dubai': 'Дубай',
  'Asia/Kolkata': 'Калькутта',
  'Asia/Calcutta': 'Калькутта',
  'Asia/Bangkok': 'Бангкок',
  'Asia/Singapore': 'Сингапур',
  'Asia/Shanghai': 'Шанхай',
  'Asia/Seoul': 'Сеул',
  'Asia/Tokyo': 'Токио',
  'Australia/Sydney': 'Сидней',
  'America/New_York': 'Нью-Йорк',
  'America/Toronto': 'Торонто',
  'America/Chicago': 'Чикаго',
  'America/Denver': 'Денвер',
  'America/Los_Angeles': 'Лос-Анджелес',
  UTC: 'UTC',
};

function canonical(zone: string): string | null {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

let cachedZones: string[] | null = null;

/** Common zones first, then every zone the device knows, each once under its canonical name. */
export function availableTimezones(): string[] {
  if (cachedZones) return cachedZones;
  // Hermes may lack Intl.supportedValuesOf; the common list still works without it.
  const supported =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const zones = new Set<string>();
  for (const zone of [...Object.keys(CITY_RU), ...supported]) {
    const name = canonical(zone);
    if (name) zones.add(name);
  }
  cachedZones = [...zones];
  return cachedZones;
}

/** «Алматы» in Russian, "Almaty" in English; zones without a known name show their city part. */
export function timezoneCity(zone: string, locale: 'en' | 'ru'): string {
  if (locale === 'ru' && CITY_RU[zone]) return CITY_RU[zone];
  const city = zone.split('/').pop() ?? zone;
  return city.replace(/_/g, ' ');
}

/** "UTC+05:00" at `now`, so daylight-saving zones show today's offset. */
export function utcOffsetLabel(zone: string, now: number = Date.now()): string {
  const minute = Math.floor(now / 60_000) * 60_000;
  const wallClock = Date.parse(`${localDateOf(minute, zone)}T${localTimeOf(minute, zone)}:00Z`);
  const offset = Math.round((wallClock - minute) / 60_000);
  const sign = offset < 0 ? '−' : '+';
  const absolute = Math.abs(offset);
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0');
  const minutes = String(absolute % 60).padStart(2, '0');
  return `UTC${sign}${hours}:${minutes}`;
}

/** Zones whose city (either language), identifier or offset contains the query. */
export function searchTimezones(query: string, locale: 'en' | 'ru', limit = 30, now?: number): string[] {
  const needle = query.trim().toLocaleLowerCase();
  const zones = availableTimezones();
  if (!needle) return zones.slice(0, limit);
  return zones
    .filter((zone) =>
      [zone, timezoneCity(zone, 'en'), timezoneCity(zone, locale), utcOffsetLabel(zone, now)].some(
        (text) => text.toLocaleLowerCase().includes(needle),
      ),
    )
    .slice(0, limit);
}
