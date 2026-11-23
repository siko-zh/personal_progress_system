import type { LocalHabitEntry, LocalWorkSession } from '@/local-data/tracking';
import type { LocalTask } from '@/local-data/planning';
import { buildDayPlan, chooseNow, pickPlanFocus, planProgress } from './day-plan';
import type { PlanItemDto } from './types';

const at = (time: string) => Date.parse(`2026-09-22T${time}:00.000Z`);

function item(taskId: string, start: string, end: string, state: PlanItemDto['state'] = 'open'): PlanItemDto {
  return {
    taskId,
    habitId: null,
    goalId: null,
    title: taskId,
    startsAt: `2026-09-22T${start}:00.000Z`,
    endsAt: `2026-09-22T${end}:00.000Z`,
    startLabel: start,
    endLabel: end,
    state,
    trackTitle: null,
    trackColor: null,
    minutes: null,
    minimumMinutes: null,
  };
}

const morning = item('morning', '08:00', '09:00');
const noon = item('noon', '12:00', '13:00');
const evening = item('evening', '18:00', '19:00');
const plan = [morning, noon, evening];

describe('pickPlanFocus', () => {
  it('is Now while the clock is inside a block, start included, end excluded', () => {
    expect(pickPlanFocus(plan, at('12:00'))).toEqual({ kind: 'now', item: noon });
    expect(pickPlanFocus(plan, at('12:59'))).toEqual({ kind: 'now', item: noon });
    expect(pickPlanFocus(plan, at('13:00'))).toMatchObject({ kind: 'next', item: evening });
  });

  it('is Next between blocks, with the minutes left', () => {
    expect(pickPlanFocus(plan, at('09:30'))).toEqual({ kind: 'next', item: noon, minutes: 150 });
    expect(pickPlanFocus(plan, at('11:59'))).toMatchObject({ kind: 'next', minutes: 1 });
  });

  it('has nothing once every open block is behind', () => {
    expect(pickPlanFocus(plan, at('19:30'))).toBeNull();
  });

  it('never offers settled blocks', () => {
    const settled = [item('a', '12:00', '13:00', 'done'), item('b', '12:30', '13:30', 'minimum'), evening];
    expect(pickPlanFocus(settled, at('12:45'))).toMatchObject({ kind: 'next', item: evening });
  });

  it('does not keep a morning task as Now in the evening', () => {
    expect(pickPlanFocus([morning], at('20:00'))).toBeNull();
  });
});

describe('chooseNow', () => {
  const base = { hasSession: false, recoveryHabit: null, plan, nowMs: at('12:10'), anytimeTask: 'anytime', openHabit: 'habit' };

  it('lets a running session win over everything', () => {
    expect(chooseNow({ ...base, hasSession: true, recoveryHabit: 'recovery' })).toEqual({ kind: 'session' });
  });

  it('puts the recovery step before the plan', () => {
    expect(chooseNow({ ...base, recoveryHabit: 'recovery' })).toEqual({ kind: 'recovery', habit: 'recovery' });
  });

  it('follows the plan by the clock', () => {
    expect(chooseNow(base)).toEqual({ kind: 'now', item: noon });
    expect(chooseNow({ ...base, nowMs: at('09:30') })).toMatchObject({ kind: 'next', item: noon });
  });

  it('falls back to work without a time, then to an open habit', () => {
    expect(chooseNow({ ...base, nowMs: at('20:00') })).toEqual({ kind: 'anytime', task: 'anytime' });
    expect(chooseNow({ ...base, nowMs: at('20:00'), anytimeTask: null })).toEqual({ kind: 'habit', habit: 'habit' });
    expect(chooseNow({ ...base, nowMs: at('20:00'), anytimeTask: null, openHabit: null })).toBeNull();
  });
});

describe('planProgress', () => {
  it('counts done and kept minimums as settled', () => {
    expect(planProgress([morning, item('d', '10:00', '11:00', 'done'), item('m', '11:00', '12:00', 'minimum')])).toEqual({
      planDone: 2,
      planTotal: 3,
    });
  });
});

describe('buildDayPlan', () => {
  const task = (id: string, patch: Partial<LocalTask>): LocalTask =>
    ({
      id,
      goalId: 'g1',
      habitId: null,
      title: id,
      status: 'TODO',
      scheduledStart: null,
      scheduledEnd: null,
      estimatedMinutes: null,
      minimumMinutes: null,
      ...patch,
    }) as LocalTask;
  const entry = (habitId: string, status: LocalHabitEntry['status']) => ({ habitId, status }) as LocalHabitEntry;
  const input = {
    entries: [] as LocalHabitEntry[],
    tracks: { g1: { title: 'English', color: 'violet' as const } },
    habitMinimums: new Map<string, number | null>([['h1', 15]]),
    missedIds: new Set<string>(),
    today: '2026-09-22',
    timezone: 'UTC',
  };

  it('orders today\'s timed tasks and habit blocks, leaving out others, missed and skipped', () => {
    const result = buildDayPlan({
      ...input,
      missedIds: new Set(['missed']),
      tasks: [
        task('late', { scheduledStart: '2026-09-22T15:00:00.000Z', scheduledEnd: '2026-09-22T15:30:00.000Z' }),
        task('early', { scheduledStart: '2026-09-22T07:00:00.000Z', scheduledEnd: '2026-09-22T07:20:00.000Z', habitId: 'h1' }),
        task('anytime', {}),
        task('tomorrow', { scheduledStart: '2026-09-23T07:00:00.000Z' }),
        task('missed', { scheduledStart: '2026-09-22T06:00:00.000Z' }),
        task('skipped', { scheduledStart: '2026-09-22T08:00:00.000Z', status: 'SKIPPED' }),
      ],
    });
    expect(result.map((entry) => entry.taskId)).toEqual(['early', 'late']);
    expect(result[0]).toMatchObject({ startLabel: '07:00', endLabel: '07:20', minutes: 20, minimumMinutes: 15, trackTitle: 'English' });
    expect(result[1]).toMatchObject({ minutes: null, minimumMinutes: null });
  });

  it('takes the state from the task, or from the habit entry for a habit block', () => {
    const start = { scheduledStart: '2026-09-22T07:00:00.000Z', scheduledEnd: '2026-09-22T07:20:00.000Z' };
    const states = (entries: LocalHabitEntry[], status: LocalTask['status'] = 'TODO') =>
      buildDayPlan({ ...input, entries, tasks: [task('t', { ...start, habitId: 'h1', status })] }).map((e) => e.state);
    expect(states([])).toEqual(['open']);
    expect(states([entry('h1', 'DONE')])).toEqual(['done']);
    expect(states([entry('h1', 'MINIMUM')])).toEqual(['minimum']);
    expect(states([], 'COMPLETED')).toEqual(['done']);
    expect(states([entry('h1', 'SKIPPED')])).toEqual([]);
  });

  it('reads the day and the labels in the profile timezone, not UTC', () => {
    // Almaty is UTC+5: 22:30 UTC on the 22nd is 03:30 on the 23rd, 18:00 UTC is still the 22nd.
    const result = buildDayPlan({
      ...input,
      today: '2026-09-23',
      timezone: 'Asia/Almaty',
      tasks: [
        task('night', { scheduledStart: '2026-09-22T22:30:00.000Z', scheduledEnd: '2026-09-22T23:30:00.000Z' }),
        task('yesterday', { scheduledStart: '2026-09-22T18:00:00.000Z', scheduledEnd: '2026-09-22T19:00:00.000Z' }),
        task('evening', { scheduledStart: '2026-09-23T14:00:00.000Z', scheduledEnd: '2026-09-23T15:00:00.000Z' }),
      ],
    });
    expect(result.map((entry) => [entry.taskId, entry.startLabel, entry.endLabel])).toEqual([
      ['night', '03:30', '04:30'],
      ['evening', '19:00', '20:00'],
    ]);
  });

  it('gives a block without an end the estimate, else an hour (as the Calendar does)', () => {
    const [a, b] = buildDayPlan({
      ...input,
      tasks: [
        task('a', { scheduledStart: '2026-09-22T07:00:00.000Z', estimatedMinutes: 45 }),
        task('b', { scheduledStart: '2026-09-22T09:00:00.000Z' }),
      ],
    });
    expect([a.endLabel, b.endLabel]).toEqual(['07:45', '10:00']);
  });

  describe('work logged without a block', () => {
    const habit = { id: 'h1', title: 'Read', goalId: 'g1', measurementType: 'TIME' as const, todayValue: 25 };
    const session = (start: string, minutes: number) =>
      ({ habitId: 'h1', status: 'COMPLETED', startedAt: `2026-09-22T${start}:00.000Z`, endedAt: null, durationMinutes: minutes }) as LocalWorkSession;
    const done = (status: LocalHabitEntry['status']) =>
      ({ habitId: 'h1', status, updatedAt: '2026-09-22T20:00:00.000Z' }) as LocalHabitEntry;
    const plan = (over: Partial<Parameters<typeof buildDayPlan>[0]>) =>
      buildDayPlan({ ...input, tasks: [], habits: [habit], sessions: [session('08:00', 10), session('09:00', 15)], ...over });

    it('joins the plan as a settled row at the first session, with the logged minutes', () => {
      expect(plan({ entries: [done('DONE')] })).toEqual([
        expect.objectContaining({
          taskId: 'habit:h1', habitId: 'h1', state: 'done', startLabel: '08:00', endLabel: '09:15', minutes: 25, trackTitle: 'English',
        }),
      ]);
      expect(plan({ entries: [done('MINIMUM')] })[0].state).toBe('minimum');
    });

    it('uses the entry time when there is no session', () => {
      expect(plan({ entries: [done('DONE')], sessions: [] })[0]).toMatchObject({ startLabel: '20:00', endLabel: '20:00' });
    });

    it('shows the entry time in the profile timezone', () => {
      // 10:00 UTC is 15:00 in Almaty (UTC+5).
      const entryAt = { habitId: 'h1', status: 'DONE', updatedAt: '2026-09-22T10:00:00.000Z' } as LocalHabitEntry;
      expect(plan({ entries: [entryAt], sessions: [], timezone: 'Asia/Almaty' })[0]).toMatchObject({
        synthetic: true, startLabel: '15:00', endLabel: '15:00',
      });
    });

    it('still shows a done habit whose own block was skipped', () => {
      const skippedBlock = task('t', { scheduledStart: '2026-09-22T12:00:00.000Z', habitId: 'h1', status: 'SKIPPED' });
      expect(plan({ entries: [done('DONE')], tasks: [skippedBlock] }).map((entry) => entry.taskId)).toEqual(['habit:h1']);
    });

    it('stays hidden when today\'s block of that habit is missed', () => {
      const missed = task('t', { scheduledStart: '2026-09-22T06:00:00.000Z', habitId: 'h1' });
      expect(plan({ entries: [done('DONE')], tasks: [missed], missedIds: new Set(['t']) })).toEqual([]);
    });

    it('leaves out skipped, unlogged and habits that already have a block', () => {
      expect(plan({ entries: [done('SKIPPED')] })).toEqual([]);
      expect(plan({ entries: [] })).toEqual([]);
      const block = task('t', { scheduledStart: '2026-09-22T12:00:00.000Z', scheduledEnd: '2026-09-22T12:30:00.000Z', habitId: 'h1' });
      expect(plan({ entries: [done('DONE')], tasks: [block] }).map((entry) => entry.taskId)).toEqual(['t']);
    });
  });
});
