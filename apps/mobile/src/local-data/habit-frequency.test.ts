import { cadenceFrequency, habitCadence, habitDueOn, pinnedWeekdays } from './habit-frequency';

const habit = (frequencyType: 'DAILY' | 'WEEKLY' | 'TIMES_PER_WEEK' | 'TIMES_PER_MONTH', config: unknown = null) => ({
  frequencyType,
  frequencyConfig: config === null ? null : JSON.stringify(config),
});

// Monday 21 – Sunday 27 September 2026.
const MONDAY = '2026-09-21';
const TUESDAY = '2026-09-22';
const THURSDAY = '2026-09-24';

describe('habit frequency', () => {
  it('round-trips every cadence through the stored frequency columns', () => {
    for (const cadence of [
      { kind: 'DAILY' as const },
      { kind: 'WEEKLY_TIMES' as const, times: 3 },
      { kind: 'WEEKDAYS' as const, days: [1, 3, 5] },
      { kind: 'MONTHLY_TIMES' as const, times: 6 },
    ]) {
      expect(habitCadence(cadenceFrequency(cadence))).toEqual(cadence);
    }
    expect(cadenceFrequency({ kind: 'WEEKDAYS', days: [5, 1, 3, 3, 9] })).toEqual({
      frequencyType: 'TIMES_PER_WEEK',
      frequencyConfig: '{"times":3,"days":[1,3,5]}',
    });
  });

  it('reads legacy and malformed configs safely', () => {
    expect(habitCadence(habit('WEEKLY'))).toEqual({ kind: 'WEEKLY_TIMES', times: 1 });
    expect(habitCadence({ frequencyType: 'TIMES_PER_WEEK', frequencyConfig: '{bad' })).toEqual({
      kind: 'WEEKLY_TIMES',
      times: 3,
    });
    expect(pinnedWeekdays(habit('TIMES_PER_WEEK', { times: 2 }))).toBeNull();
    expect(pinnedWeekdays(habit('TIMES_PER_WEEK', { times: 2, days: [2, 4] }))).toEqual([2, 4]);
  });

  it('shows pinned weekdays only on those days', () => {
    const pinned = habit('TIMES_PER_WEEK', { times: 2, days: [1, 4] });

    expect(habitDueOn(pinned, MONDAY, new Set())).toBe(true);
    expect(habitDueOn(pinned, TUESDAY, new Set())).toBe(false);
    expect(habitDueOn(pinned, THURSDAY, new Set([MONDAY]))).toBe(true);
  });

  it('keeps a weekly or monthly quota open until earlier days of the period meet it', () => {
    const twiceAWeek = habit('TIMES_PER_WEEK', { times: 2 });
    const monthly = habit('TIMES_PER_MONTH', { times: 1 });

    expect(habitDueOn(twiceAWeek, THURSDAY, new Set([MONDAY]))).toBe(true);
    expect(habitDueOn(twiceAWeek, THURSDAY, new Set([MONDAY, TUESDAY]))).toBe(false);
    // Last week's days do not count toward this week.
    expect(habitDueOn(twiceAWeek, MONDAY, new Set(['2026-09-19', '2026-09-20']))).toBe(true);
    expect(habitDueOn(monthly, '2026-09-30', new Set(['2026-09-02']))).toBe(false);
    expect(habitDueOn(monthly, '2026-10-01', new Set(['2026-09-02']))).toBe(true);
    expect(habitDueOn(habit('DAILY'), TUESDAY, new Set([TUESDAY]))).toBe(true);
  });
});
