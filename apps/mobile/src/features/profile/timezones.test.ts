import { availableTimezones, searchTimezones, timezoneCity, utcOffsetLabel } from './timezones';

const SUMMER = Date.parse('2026-07-01T12:00:00Z');
const WINTER = Date.parse('2026-01-15T12:00:00Z');

describe('timezones', () => {
  it('lists every zone once under a name this device accepts, common ones first', () => {
    const zones = availableTimezones();
    expect(new Set(zones).size).toBe(zones.length);
    expect(zones.slice(0, 3)).toEqual(['Europe/Kaliningrad', 'Europe/Moscow', 'Europe/Samara']);
    expect(zones).toEqual(expect.arrayContaining(['Asia/Almaty', 'Asia/Tashkent', 'America/New_York']));
    for (const zone of zones) {
      expect(() => new Intl.DateTimeFormat('en', { timeZone: zone })).not.toThrow();
    }
  });

  it('names cities in the current language', () => {
    expect(timezoneCity('Asia/Almaty', 'ru')).toBe('Алматы');
    expect(timezoneCity('Asia/Almaty', 'en')).toBe('Almaty');
    expect(timezoneCity('America/Argentina/Buenos_Aires', 'ru')).toBe('Buenos Aires');
  });

  it('shows the offset in effect on the given day', () => {
    expect(utcOffsetLabel('UTC', SUMMER)).toBe('UTC+00:00');
    expect(utcOffsetLabel('Asia/Tashkent', SUMMER)).toBe('UTC+05:00');
    expect(utcOffsetLabel('Asia/Kolkata', SUMMER)).toBe('UTC+05:30');
    expect(utcOffsetLabel('America/New_York', SUMMER)).toBe('UTC−04:00');
    expect(utcOffsetLabel('America/New_York', WINTER)).toBe('UTC−05:00');
  });

  it('finds zones by Russian or English city, identifier or offset', () => {
    expect(searchTimezones('ташк', 'ru')).toContain('Asia/Tashkent');
    expect(searchTimezones('new york', 'en')).toContain('America/New_York');
    expect(searchTimezones('asia/alm', 'en')).toEqual(['Asia/Almaty']);
    expect(searchTimezones('+05:30', 'en', 30, SUMMER)).toContain(
      new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata' }).resolvedOptions().timeZone,
    );
    expect(searchTimezones('', 'ru', 5)).toHaveLength(5);
  });
});
