import { trackMinutesOfPlan } from './track-minutes';
import type { PlanItemDto } from './types';

function item(partial: Partial<PlanItemDto> & Pick<PlanItemDto, 'startsAt' | 'endsAt'>): PlanItemDto {
  return {
    taskId: 't',
    habitId: null,
    goalId: 'g-java',
    title: 'x',
    startLabel: '',
    endLabel: '',
    state: 'open',
    trackTitle: 'Java',
    trackColor: 'teal',
    minutes: null,
    minimumMinutes: null,
    ...partial,
  };
}

describe('trackMinutesOfPlan', () => {
  it('sums minutes per track in order of first appearance and counts settled and synthetic rows', () => {
    const result = trackMinutesOfPlan([
      item({ startsAt: '2026-09-22T08:00:00Z', endsAt: '2026-09-22T09:00:00Z' }),
      item({ startsAt: '2026-09-22T09:00:00Z', endsAt: '2026-09-22T09:50:00Z', goalId: 'g-en', trackTitle: 'English', trackColor: 'violet', state: 'done' }),
      item({ startsAt: '2026-09-22T10:00:00Z', endsAt: '2026-09-22T11:15:00Z', synthetic: true, minutes: 75, state: 'done' }),
    ]);
    expect(result.map((r) => [r.name, r.color, r.minutes])).toEqual([
      ['Java', 'teal', 135],
      ['English', 'violet', 50],
    ]);
  });

  it('counts logged minutes of a synthetic row, not the span between its sessions', () => {
    const result = trackMinutesOfPlan([
      item({ startsAt: '2026-09-22T08:00:00Z', endsAt: '2026-09-22T18:20:00Z', synthetic: true, minutes: 40, state: 'done' }),
      item({ startsAt: '2026-09-22T08:00:00Z', endsAt: '2026-09-22T18:20:00Z', synthetic: true, minutes: null, state: 'done' }),
    ]);
    expect(result.map((r) => r.minutes)).toEqual([40]);
  });

  it('keys tracks by goal, so two goals sharing a title and color stay apart', () => {
    const result = trackMinutesOfPlan([
      item({ startsAt: '2026-09-22T08:00:00Z', endsAt: '2026-09-22T09:00:00Z', goalId: 'a' }),
      item({ startsAt: '2026-09-22T09:00:00Z', endsAt: '2026-09-22T09:30:00Z', goalId: 'b' }),
    ]);
    expect(result.map((r) => r.minutes)).toEqual([60, 30]);
  });

  it('sums overlapping blocks on purpose: planned minutes, not wall-clock time', () => {
    const result = trackMinutesOfPlan([
      item({ startsAt: '2026-09-22T09:00:00Z', endsAt: '2026-09-22T10:00:00Z' }),
      item({ startsAt: '2026-09-22T09:00:00Z', endsAt: '2026-09-22T10:00:00Z' }),
    ]);
    expect(result.map((r) => r.minutes)).toEqual([120]);
  });

  it('skips rows without a track or length', () => {
    expect(
      trackMinutesOfPlan([
        item({ startsAt: '2026-09-22T08:00:00Z', endsAt: '2026-09-22T09:00:00Z', trackTitle: null, trackColor: null }),
        item({ startsAt: '2026-09-22T08:00:00Z', endsAt: '2026-09-22T08:00:00Z' }),
      ]),
    ).toEqual([]);
  });
});
