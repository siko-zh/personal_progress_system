import { formatPlanningTime, planningMinutes } from './time';

describe('formatPlanningTime', () => {
  it('keeps local-time values compact', () => {
    expect(formatPlanningTime('09:05:00', 'en-US')).toBe('09:05');
  });

  it('formats scheduled instants instead of slicing the year', () => {
    const result = formatPlanningTime('2026-10-01T15:45:00Z', 'en-GB');

    expect(result).toMatch(/^\d{2}:\d{2}$/);
    expect(result).not.toContain('2026');
  });

  it('positions local times on a day axis', () => {
    expect(planningMinutes('09:30:00')).toBe(570);
  });

  it('uses the workspace timezone instead of the device timezone for scheduled instants', () => {
    expect(formatPlanningTime('2026-09-21T07:30:00.000Z', 'en-GB', 'Europe/Prague')).toBe('09:30');
    expect(planningMinutes('2026-09-21T07:30:00.000Z', 'Europe/Prague')).toBe(570);
  });
});
