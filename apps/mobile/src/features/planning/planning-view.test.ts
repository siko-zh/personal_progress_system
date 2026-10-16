import { dragDeltaMinutes } from './draggable-block';
import { axisMinuteAt, DAY_AXIS, dayAxisHeight, dayAxisTop, formatPlanningTime, planningMinutes } from './time';

describe('dragging a block', () => {
  it('moves in quarter hours and stays inside the day', () => {
    const hour = DAY_AXIS.hourHeight;
    // 18:00–19:00
    expect(dragDeltaMinutes(0.6 * hour, 18 * 60, 19 * 60)).toBe(30);
    expect(dragDeltaMinutes(0.1 * hour, 18 * 60, 19 * 60)).toBe(0);
    expect(dragDeltaMinutes(-1.2 * hour, 18 * 60, 19 * 60)).toBe(-75);
    expect(dragDeltaMinutes(10 * hour, 18 * 60, 19 * 60)).toBe(5 * 60);
    expect(dragDeltaMinutes(-30 * hour, 18 * 60, 19 * 60)).toBe(-18 * 60);
  });
});

describe('day axis layout', () => {
  it('leaves room for the first and the last hour label', () => {
    // An 08:00–21:00 axis: labels are centred on their lines.
    const firstLabelTop = dayAxisTop(8 * 60, 8) - DAY_AXIS.labelOffset;
    const lastLabelBottom = dayAxisTop(21 * 60, 8) + DAY_AXIS.labelOffset;

    expect(firstLabelTop).toBeGreaterThanOrEqual(0);
    expect(lastLabelBottom).toBeLessThanOrEqual(dayAxisHeight(8, 21));
    expect(dayAxisTop(9 * 60 + 30, 8) - dayAxisTop(8 * 60, 8)).toBe(1.5 * DAY_AXIS.hourHeight);
  });

  it('turns a tap into the quarter hour under it, inside the axis', () => {
    const at = (minutes: number) => dayAxisTop(minutes, 8);

    expect(axisMinuteAt(at(18 * 60 + 7), 8, 22)).toBe(18 * 60);
    expect(axisMinuteAt(at(18 * 60 + 15), 8, 22)).toBe(18 * 60 + 15);
    expect(axisMinuteAt(0, 8, 22)).toBe(8 * 60);
    expect(axisMinuteAt(dayAxisHeight(8, 22), 8, 22)).toBe(22 * 60 - 15);
  });
});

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
