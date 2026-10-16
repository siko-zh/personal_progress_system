import { missedActions, type MissedActionSources } from './missed-actions';
import type { LocalAvailabilityRule, LocalTask } from './planning';
import type { LocalHabitEntry, LocalWorkSession } from './tracking';

// Tuesday 13:07 UTC: "later today" starts from 13:10.
const NOW = '2026-09-22T13:07:00.000Z';

function rule(dayOfWeek: number, startTime: string, endTime: string): LocalAvailabilityRule {
  return {
    id: `rule-${dayOfWeek}-${startTime}`,
    workspaceId: 'workspace-1',
    dayOfWeek,
    startTime,
    endTime,
    kind: 'AVAILABLE',
    source: 'MANUAL',
    active: true,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  };
}

function task(id: string, start: string, end: string, overrides: Partial<LocalTask> = {}): LocalTask {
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
    scheduledStart: start,
    scheduledEnd: end,
    scheduleSource: 'MANUAL',
    status: 'TODO',
    priority: 'MEDIUM',
    skipReason: null,
    completedAt: null,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    ...overrides,
  };
}

function session(overrides: Partial<LocalWorkSession>): LocalWorkSession {
  return {
    id: 'session-1',
    workspaceId: 'workspace-1',
    taskId: null,
    taskTitle: null,
    habitId: null,
    habitTitle: null,
    title: null,
    goalId: null,
    goalTitle: null,
    startedAt: '2026-09-22T09:00:00.000Z',
    endedAt: '2026-09-22T09:20:00.000Z',
    durationMinutes: 20,
    focusMode: 'SIMPLE',
    plannedMinutes: null,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
    currentPhase: 'FOCUS',
    phaseStartedAt: '2026-09-22T09:00:00.000Z',
    phaseElapsedSeconds: 0,
    focusedSeconds: 1200,
    completedFocusCycles: 0,
    pausedAt: null,
    trackingMethod: 'TIMER',
    resultNote: null,
    status: 'COMPLETED',
    createdAt: '2026-09-22T09:00:00.000Z',
    updatedAt: '2026-09-22T09:20:00.000Z',
    ...overrides,
  };
}

function entry(habitId: string, localDate: string, status: LocalHabitEntry['status']): LocalHabitEntry {
  return {
    id: `entry-${habitId}-${localDate}`,
    workspaceId: 'workspace-1',
    habitId,
    localDate,
    status,
    value: null,
    note: null,
    skipReason: status === 'SKIPPED' ? 'TIRED' : null,
    createdAt: `${localDate}T20:00:00.000Z`,
    updatedAt: `${localDate}T20:00:00.000Z`,
  };
}

function sources(
  tasks: LocalTask[],
  extra: Partial<Omit<MissedActionSources, 'tasks' | 'constraints'>> & {
    rules?: LocalAvailabilityRule[];
  } = {},
): MissedActionSources {
  return {
    tasks,
    sessions: extra.sessions ?? [],
    entries: extra.entries ?? [],
    now: extra.now ?? NOW,
    constraints: {
      timezone: 'UTC',
      // Tuesday and Wednesday afternoons are free.
      rules: extra.rules ?? [rule(2, '12:00', '18:00'), rule(3, '12:00', '18:00')],
      commitments: [],
      tasks,
    },
  };
}

describe('missed actions', () => {
  it('offers the first free slot left today and the same time tomorrow', () => {
    const [missed] = missedActions(
      sources([task('essay', '2026-09-22T12:00:00.000Z', '2026-09-22T12:45:00.000Z', { minimumMinutes: 15 })]),
    );

    expect(missed.task.id).toBe('essay');
    expect(missed.planned).toEqual({ date: '2026-09-22', startTime: '12:00', endTime: '12:45' });
    expect(missed.laterToday).toEqual({ date: '2026-09-22', startTime: '13:10', endTime: '13:55' });
    expect(missed.tomorrow).toEqual({ date: '2026-09-23', startTime: '12:00', endTime: '12:45' });
    expect(missed.minimumMinutes).toBe(15);
  });

  it('only counts actions whose planned end has passed and that are still to do', () => {
    const result = missedActions(
      sources([
        task('running-late', '2026-09-22T12:30:00.000Z', '2026-09-22T13:30:00.000Z'),
        task('done', '2026-09-22T12:00:00.000Z', '2026-09-22T12:30:00.000Z', { status: 'COMPLETED' }),
        task('skipped', '2026-09-22T12:00:00.000Z', '2026-09-22T12:30:00.000Z', { status: 'SKIPPED' }),
        task('unscheduled', '2026-09-22T12:00:00.000Z', '2026-09-22T12:30:00.000Z', {
          scheduledStart: null,
          scheduledEnd: null,
        }),
        task('last-week', '2026-09-15T12:00:00.000Z', '2026-09-15T12:30:00.000Z'),
        task('six-days-ago', '2026-09-16T12:00:00.000Z', '2026-09-16T12:30:00.000Z'),
        task('yesterday', '2026-09-21T16:00:00.000Z', '2026-09-21T16:30:00.000Z'),
      ]),
    );

    // Newest plan first; nothing older than the last seven days.
    expect(result.map((item) => item.task.id)).toEqual(['yesterday', 'six-days-ago']);
  });

  it('lets recorded work decide: a session on the task, or the habit handled that day', () => {
    const result = missedActions(
      sources(
        [
          task('worked', '2026-09-22T12:00:00.000Z', '2026-09-22T12:30:00.000Z'),
          task('running', '2026-09-22T12:00:00.000Z', '2026-09-22T12:30:00.000Z'),
          task('abandoned', '2026-09-22T12:00:00.000Z', '2026-09-22T12:30:00.000Z'),
          task('habit-done', '2026-09-21T12:00:00.000Z', '2026-09-21T12:30:00.000Z', { habitId: 'read' }),
          task('habit-skipped', '2026-09-20T12:00:00.000Z', '2026-09-20T12:30:00.000Z', { habitId: 'run' }),
          task('habit-session', '2026-09-19T12:00:00.000Z', '2026-09-19T12:30:00.000Z', { habitId: 'java' }),
          task('habit-other-day', '2026-09-18T12:00:00.000Z', '2026-09-18T12:30:00.000Z', { habitId: 'read' }),
        ],
        {
          sessions: [
            session({ id: 's1', taskId: 'worked' }),
            session({ id: 's2', taskId: 'running', status: 'RUNNING', durationMinutes: null }),
            session({ id: 's3', taskId: 'abandoned', status: 'ABANDONED' }),
            session({ id: 's4', habitId: 'java', startedAt: '2026-09-19T07:00:00.000Z' }),
          ],
          entries: [entry('read', '2026-09-21', 'DONE'), entry('run', '2026-09-20', 'SKIPPED')],
        },
      ),
    );

    expect(result.map((item) => item.task.id)).toEqual(['abandoned', 'habit-other-day']);
  });

  it('moves tomorrow to its first free slot when the same time is taken', () => {
    const essay = task('essay', '2026-09-22T12:00:00.000Z', '2026-09-22T13:00:00.000Z');
    const busy = task('busy', '2026-09-23T12:30:00.000Z', '2026-09-23T13:30:00.000Z', { status: 'COMPLETED' });

    const [missed] = missedActions(sources([essay, busy]));

    expect(missed.tomorrow).toEqual({ date: '2026-09-23', startTime: '13:30', endTime: '14:30' });
  });

  it('offers no move when no free time fits', () => {
    const late = '2026-09-22T17:30:00.000Z';
    const [missed] = missedActions(
      sources([task('essay', '2026-09-22T12:00:00.000Z', '2026-09-22T13:00:00.000Z')], {
        now: late,
        rules: [rule(2, '12:00', '18:00')],
      }),
    );

    expect(missed.laterToday).toBeNull();
    expect(missed.tomorrow).toBeNull();
    expect(missed.minimumMinutes).toBeNull();
  });
});
