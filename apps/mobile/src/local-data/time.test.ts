import {
  addDays,
  addMonths,
  daysBetween,
  isoDayOfWeek,
  isoWeek,
  localDateOf,
  localTimeOf,
  mondayOf,
  startOfLocalDay,
  zonedDateTimeToUtc,
} from './time';

describe('local calendar arithmetic', () => {
  it('uses the workspace timezone for day boundaries', () => {
    expect(localDateOf('2026-09-21T22:30:00.000Z', 'Europe/Prague')).toBe('2026-09-22');
    expect(localDateOf('2026-09-21T22:30:00.000Z', 'UTC')).toBe('2026-09-21');
    expect(localDateOf('2026-09-22T03:00:00.000Z', 'America/New_York')).toBe('2026-09-21');
    expect(localTimeOf('2026-09-21T22:30:00.000Z', 'Europe/Prague')).toBe('00:30');
  });

  it('converts local wall-clock times to UTC across DST changes', () => {
    expect(zonedDateTimeToUtc('2026-07-01', '09:00', 'Europe/Prague')).toBe(
      '2026-07-01T07:00:00.000Z',
    );
    expect(zonedDateTimeToUtc('2026-12-01', '09:00', 'Europe/Prague')).toBe(
      '2026-12-01T08:00:00.000Z',
    );
    // 02:30 does not exist on 29 March 2026 in Prague; it moves forward.
    expect(zonedDateTimeToUtc('2026-03-29', '02:30', 'Europe/Prague')).toBe(
      '2026-03-29T01:30:00.000Z',
    );
    expect(startOfLocalDay('2026-10-25', 'Europe/Prague')).toBe('2026-10-24T22:00:00.000Z');
    expect(zonedDateTimeToUtc('2026-09-22', '10:15', 'Asia/Tokyo')).toBe(
      '2026-09-22T01:15:00.000Z',
    );
  });

  it('adds days and months without timezone drift', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-05-31', -3)).toBe('2026-02-28');
    expect(addMonths('2026-09-22', -12)).toBe('2025-09-22');
    expect(daysBetween('2026-09-01', '2026-09-22')).toBe(21);
  });

  it('follows ISO weeks starting on Monday', () => {
    expect(isoDayOfWeek('2026-09-21')).toBe(1);
    expect(isoDayOfWeek('2026-09-27')).toBe(7);
    expect(mondayOf('2026-09-27')).toBe('2026-09-21');
    expect(isoWeek('2026-09-21')).toEqual({ week: 39, year: 2026 });
    expect(isoWeek('2027-01-01')).toEqual({ week: 53, year: 2026 });
  });
});
