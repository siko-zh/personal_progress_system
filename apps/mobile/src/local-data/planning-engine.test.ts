import type { LocalAvailabilityRule, LocalFixedCommitment, LocalTask } from './planning';
import {
  canPlace,
  carveSeeds,
  checkManualPlacement,
  earliestSlot,
  freeWindows,
  hasConflict,
  selectCandidates,
  type PlanningConstraints,
} from './planning-engine';

const MONDAY = '2026-09-21';

function rule(
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  kind: LocalAvailabilityRule['kind'] = 'AVAILABLE',
): LocalAvailabilityRule {
  return {
    id: `${kind}-${dayOfWeek}-${startTime}`,
    workspaceId: 'workspace-1',
    dayOfWeek,
    startTime,
    endTime,
    kind,
    source: 'MANUAL',
    active: true,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  };
}

function fixed(title: string, startTime: string, endTime: string, date: string | null, dayOfWeek: number | null): LocalFixedCommitment {
  return {
    id: `fixed-${title}`,
    workspaceId: 'workspace-1',
    title,
    date,
    dayOfWeek,
    startTime,
    endTime,
    source: 'MANUAL',
    recurring: dayOfWeek !== null,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  };
}

function task(id: string, scheduledStart: string | null, scheduledEnd: string | null, status: LocalTask['status'] = 'TODO'): LocalTask {
  return {
    id,
    workspaceId: 'workspace-1',
    goalId: null,
    areaId: null,
    habitId: null,
    title: id,
    description: null,
    taskType: 'DEEP_WORK',
    estimatedMinutes: 60,
    minimumMinutes: null,
    scheduledStart,
    scheduledEnd,
    scheduleSource: scheduledStart ? 'MANUAL' : null,
    status,
    priority: 'MEDIUM',
    skipReason: null,
    completedAt: null,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  };
}

function constraints(partial: Partial<PlanningConstraints>): PlanningConstraints {
  return { timezone: 'UTC', rules: [], commitments: [], tasks: [], ...partial };
}

describe('deterministic planning engine', () => {
  it('subtracts avoid rules, fixed commitments and scheduled work from availability', () => {
    const windows = freeWindows(
      MONDAY,
      constraints({
        rules: [rule(1, '09:00', '18:00'), rule(1, '12:00', '13:00', 'AVOID'), rule(2, '09:00', '18:00')],
        commitments: [fixed('Class', '15:00', '16:00', null, 1), fixed('Dentist', '09:00', '10:00', '2026-09-28', null)],
        tasks: [
          task('task-1', '2026-09-21T10:00:00.000Z', '2026-09-21T11:00:00.000Z'),
          task('task-archived', '2026-09-21T16:00:00.000Z', '2026-09-21T18:00:00.000Z', 'ARCHIVED'),
          task('task-unscheduled', null, null),
        ],
      }),
    );

    expect(windows.map((window) => [window.startTime, window.endTime, window.durationMinutes])).toEqual([
      ['09:00', '10:00', 60],
      ['11:00', '12:00', 60],
      ['13:00', '15:00', 120],
      ['16:00', '18:00', 120],
    ]);
  });

  it('labels the preferred part of a free window', () => {
    const windows = freeWindows(
      MONDAY,
      constraints({ rules: [rule(1, '09:00', '17:00'), rule(1, '13:00', '15:00', 'PREFERRED')] }),
    );

    expect(windows.map((window) => [window.startTime, window.endTime, window.preferred])).toEqual([
      ['09:00', '13:00', false],
      ['13:00', '15:00', true],
      ['15:00', '17:00', false],
    ]);
  });

  it('does not treat a preferred-only window as available time', () => {
    const windows = freeWindows(
      MONDAY,
      constraints({ rules: [rule(1, '13:00', '15:00', 'PREFERRED')] }),
    );

    expect(windows).toEqual([]);
    expect(canPlace(MONDAY, '13:00', '14:00', constraints({
      rules: [rule(1, '13:00', '15:00', 'PREFERRED')],
    }))).toBe(false);
  });

  it('keeps preference boundaries soft for placements and longer candidate slots', () => {
    const planning = constraints({
      rules: [rule(1, '09:00', '12:00'), rule(1, '10:00', '11:00', 'PREFERRED')],
    });

    expect(canPlace(MONDAY, '09:30', '11:30', planning)).toBe(true);
    expect(carveSeeds(MONDAY, 1, 120, planning)).toEqual([
      { date: MONDAY, start: 540, end: 660, preferred: false },
      { date: MONDAY, start: 600, end: 720, preferred: false },
    ]);
  });

  it('clips tasks to the local day of the workspace timezone', () => {
    const planning = constraints({
      timezone: 'Europe/Prague',
      rules: [rule(1, '00:00', '23:59')],
      // 23:00 Sunday → 01:00 Monday in Prague.
      tasks: [task('late', '2026-09-20T21:00:00.000Z', '2026-09-20T23:00:00.000Z')],
    });

    expect(freeWindows(MONDAY, planning)[0].startTime).toBe('01:00');
    expect(canPlace(MONDAY, '00:30', '01:00', planning)).toBe(false);
    expect(canPlace(MONDAY, '01:00', '02:00', planning)).toBe(true);
  });

  it('rejects inverted, unavailable and overlapping placements but allows moving a task', () => {
    const planning = constraints({
      rules: [rule(1, '09:00', '12:00')],
      tasks: [task('task-1', '2026-09-21T09:00:00.000Z', '2026-09-21T10:00:00.000Z')],
    });

    expect(canPlace(MONDAY, '10:00', '09:30', planning)).toBe(false);
    expect(canPlace(MONDAY, '11:30', '12:30', planning)).toBe(false);
    expect(canPlace(MONDAY, '09:30', '10:30', planning)).toBe(false);
    expect(canPlace(MONDAY, '09:30', '10:30', planning, 'task-1')).toBe(true);
    expect(hasConflict(planning.tasks[0], planning)).toBe(false);
    // Outside free time is the user's choice, not a conflict; overlapping another plan is.
    expect(
      hasConflict(task('outside', '2026-09-21T13:00:00.000Z', '2026-09-21T14:00:00.000Z'), planning),
    ).toBe(false);
    expect(
      hasConflict(task('overlap', '2026-09-21T09:30:00.000Z', '2026-09-21T10:30:00.000Z'), planning),
    ).toBe(true);
  });

  it('checks a manual placement against fixed time and plans, and notes when it is outside free time', () => {
    const planning = constraints({
      rules: [rule(1, '09:00', '12:00'), rule(1, '11:00', '12:00', 'AVOID')],
      commitments: [fixed('Gym', '18:00', '19:00', null, 1)],
      tasks: [task('task-1', '2026-09-21T09:00:00.000Z', '2026-09-21T10:00:00.000Z')],
    });

    expect(checkManualPlacement(MONDAY, '10:00', '11:00', planning)).toEqual({ fits: true, outsideFreeTime: false });
    expect(checkManualPlacement(MONDAY, '20:00', '21:00', planning)).toEqual({ fits: true, outsideFreeTime: true });
    // An avoid window is still the user's own call.
    expect(checkManualPlacement(MONDAY, '11:00', '11:30', planning)).toEqual({ fits: true, outsideFreeTime: true });
    expect(checkManualPlacement(MONDAY, '18:30', '19:30', planning).fits).toBe(false);
    expect(checkManualPlacement(MONDAY, '09:30', '10:30', planning).fits).toBe(false);
    expect(checkManualPlacement(MONDAY, '09:30', '10:30', planning, 'task-1').fits).toBe(true);
    expect(checkManualPlacement(MONDAY, '10:00', '09:30', planning).fits).toBe(false);
  });

  it('prefers preferred windows and spreads sessions across days', () => {
    const planning = constraints({
      rules: [
        ...[1, 2, 3, 4, 5, 6, 7].map((day) => rule(day, '09:00', '11:00')),
        rule(3, '18:00', '19:00'),
        rule(3, '18:00', '19:00', 'PREFERRED'),
      ],
    });
    const seeds = carveSeeds(MONDAY, 7, 60, planning);

    const candidates = selectCandidates(seeds, 3);

    expect(seeds).toHaveLength(15);
    expect(candidates.map((slot) => [slot.date, slot.startTime])).toEqual([
      ['2026-09-21', '09:00'],
      ['2026-09-23', '18:00'],
      ['2026-09-25', '09:00'],
    ]);
    expect(candidates[1]).toMatchObject({
      preferenceFit: 1,
      reasons: expect.arrayContaining(['Inside the preferred window']),
    });
    expect(candidates[2].reasons).toContain('Well spaced from the other sessions');
  });

  it('never satisfies recurrence with multiple adjacent slots on one day', () => {
    const planning = constraints({
      rules: [
        rule(1, '09:00', '12:00'),
        rule(1, '09:00', '12:00', 'PREFERRED'),
        rule(2, '09:00', '10:00'),
        rule(3, '09:00', '10:00'),
      ],
    });

    const candidates = selectCandidates(carveSeeds(MONDAY, 3, 60, planning), 3);

    expect(candidates.map((candidate) => candidate.date)).toEqual([
      '2026-09-21',
      '2026-09-22',
      '2026-09-23',
    ]);
  });

  it('finds the earliest slot that fits after a given minute, skipping taken time', () => {
    const planning = constraints({
      rules: [rule(1, '09:00', '12:00'), rule(1, '14:00', '18:00')],
      commitments: [fixed('Lecture', '14:00', '15:00', MONDAY, null)],
      tasks: [task('busy', '2026-09-21T15:00:00.000Z', '2026-09-21T15:30:00.000Z')],
    });

    expect(earliestSlot(MONDAY, 60, planning)).toEqual({ startTime: '09:00', endTime: '10:00' });
    // 11:30 leaves only 30 minutes before noon; the lecture and the busy task push it to 15:30.
    expect(earliestSlot(MONDAY, 60, planning, null, 11 * 60 + 30)).toEqual({ startTime: '15:30', endTime: '16:30' });
    expect(earliestSlot(MONDAY, 30, planning, null, 10 * 60 + 15)).toEqual({ startTime: '10:15', endTime: '10:45' });
    // The moved task's own time is free for it.
    expect(earliestSlot(MONDAY, 30, planning, 'busy', 15 * 60)).toEqual({ startTime: '15:00', endTime: '15:30' });
    expect(earliestSlot(MONDAY, 5 * 60, planning)).toBeNull();
    expect(earliestSlot('2026-09-22', 30, planning)).toBeNull();
  });

  it('frees the calendar slot of a SKIPPED scheduled task (FIX002)', () => {
    const skipped = { ...task('skip-1', '2026-09-21T09:00:00.000Z', '2026-09-21T10:00:00.000Z'), status: 'SKIPPED' as const };
    const planning = constraints({
      rules: [rule(1, '09:00', '11:00')],
      tasks: [skipped],
    });
    expect(canPlace(MONDAY, '09:00', '10:00', planning)).toBe(true);
  });
});
