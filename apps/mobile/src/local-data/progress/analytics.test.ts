import type { LocalWorkSession } from '../tracking';
import { emptyActivity } from './activity';
import { ANALYTICS_RULES, bestTime, detectPatterns, OBSERVED_ASSOCIATION, personalBaseline } from './analytics';

let sequence = 0;
function session(
  startedAt: string,
  durationMinutes: number,
  status: LocalWorkSession['status'] = 'COMPLETED',
  taskId: string | null = null,
): LocalWorkSession {
  sequence += 1;
  const started = Date.parse(startedAt);
  return {
    id: `session-${sequence}`,
    workspaceId: 'workspace-1',
    taskId,
    taskTitle: null,
    habitId: null,
    habitTitle: null,
    title: null,
    goalId: null,
    goalTitle: null,
    startedAt,
    endedAt: status === 'COMPLETED' ? new Date(started + durationMinutes * 60_000).toISOString() : null,
    durationMinutes: status === 'COMPLETED' ? durationMinutes : null,
    focusMode: 'SIMPLE',
    plannedMinutes: null,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
    currentPhase: 'FOCUS',
    phaseStartedAt: startedAt,
    phaseElapsedSeconds: 0,
    focusedSeconds: 0,
    completedFocusCycles: 0,
    pausedAt: null,
    trackingMethod: 'MANUAL',
    resultNote: null,
    status,
    createdAt: startedAt,
    updatedAt: startedAt,
  };
}

/** n sessions on consecutive weeks of a given ISO weekday offset from Monday 2026-08-03. */
function weekly(weekdayOffset: number, count: number, minutes: number, hour = '09'): LocalWorkSession[] {
  return Array.from({ length: count }, (_, week) => {
    const date = new Date(Date.UTC(2026, 7, 3 + week * 7 + weekdayOffset));
    return session(`${date.toISOString().slice(0, 10)}T${hour}:00:00.000Z`, minutes);
  });
}

describe('local analytics safety rules (spec §8.3)', () => {
  it('reports a weekday association only with enough observations and effect', () => {
    const sessions = [...weekly(0, 5, 90), ...weekly(0, 5, 90, '14'), ...weekly(1, 8, 45)];

    const patterns = detectPatterns(sessions, [], 'UTC');

    expect(patterns).toEqual([
      expect.objectContaining({
        metric: 'work_minutes',
        condition: 'weekday_MONDAY',
        comparison: 'other_weekdays',
        observations: 10,
        periodDays: ANALYTICS_RULES.patternPeriodDays,
        differencePercent: 100,
        interpretation: OBSERVED_ASSOCIATION,
      }),
    ]);
  });

  it('suppresses groups below ten observations and differences below fifteen percent', () => {
    const smallSample = [...weekly(0, 9, 120), ...weekly(1, 9, 45)];
    const smallEffect = [...weekly(0, 10, 50), ...weekly(1, 10, 45)];

    expect(detectPatterns(smallSample, [], 'UTC')).toEqual([]);
    expect(detectPatterns(smallEffect, [], 'UTC')).toEqual([]);
  });

  it('compares completion rates by daypart and area using finished sessions only', () => {
    const tasks = [
      { id: 'task-a', areaId: 'area-a' },
      { id: 'task-b', areaId: 'area-b' },
    ] as unknown as Parameters<typeof detectPatterns>[1];
    const morning = Array.from({ length: 10 }, (_, index) =>
      session(`2026-09-${String(index + 1).padStart(2, '0')}T08:00:00.000Z`, 30, 'COMPLETED', 'task-a'),
    );
    const evening = Array.from({ length: 10 }, (_, index) =>
      session(
        `2026-09-${String(index + 1).padStart(2, '0')}T19:00:00.000Z`,
        30,
        index < 5 ? 'COMPLETED' : 'ABANDONED',
        'task-b',
      ),
    );
    const running = session('2026-09-11T19:00:00.000Z', 0, 'RUNNING', 'task-b');

    const patterns = detectPatterns([...morning, ...evening, running], tasks, 'UTC');

    expect(patterns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ condition: 'daypart_MORNING', differencePercent: 100 }),
        expect.objectContaining({ condition: 'daypart_EVENING', differencePercent: -50 }),
        expect.objectContaining({ condition: 'area_area-a', comparison: 'other_areas' }),
      ]),
    );
  });

  it('computes the strongest three-hour window in local time', () => {
    const sessions = [
      session('2026-09-21T07:30:00.000Z', 90),
      session('2026-09-22T19:00:00.000Z', 30),
    ];

    expect(
      bestTime(
        sessions,
        'Europe/Prague',
        Date.parse('2026-09-20T22:00:00.000Z'),
        Date.parse('2026-09-27T22:00:00.000Z'),
      ),
    ).toEqual({ startTime: '08:00', endTime: '11:00', workMinutes: 90 });

    // Half-hour timezone (Asia/Kolkata +05:30): 03:30 UTC is 09:00 IST, 90 min -> 09:00–10:30 IST (FIX003).
    expect(
      bestTime(
        [session('2026-09-21T03:30:00.000Z', 90)],
        'Asia/Kolkata',
        Date.parse('2026-09-20T18:30:00.000Z'),
        Date.parse('2026-09-27T18:30:00.000Z'),
      ),
    ).toEqual({ startTime: '08:00', endTime: '11:00', workMinutes: 90 });
  });

  it('detects track completion-rate patterns for v3.2+ sessions without areas (FIX003)', () => {
    const trackA = Array.from({ length: 10 }, (_, index) => ({
      ...session(`2026-09-${String(index + 1).padStart(2, '0')}T08:00:00.000Z`, 30, 'COMPLETED'),
      goalId: 'goal-java',
    }));
    const trackB = Array.from({ length: 10 }, (_, index) => ({
      ...session(
        `2026-09-${String(index + 1).padStart(2, '0')}T19:00:00.000Z`,
        30,
        index < 5 ? 'COMPLETED' : 'ABANDONED',
      ),
      goalId: 'goal-english',
    }));

    const patterns = detectPatterns([...trackA, ...trackB], [], 'UTC');

    expect(patterns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          condition: 'track_goal-java',
          comparison: 'other_tracks',
          differencePercent: 100,
        }),
      ]),
    );
  });

  it('averages only active days for the personal baseline', () => {
    const activity = new Map([
      ['2026-09-01', { ...emptyActivity(), workMinutes: 60 }],
      ['2026-09-02', { ...emptyActivity(), completedHabits: 1 }],
      ['2026-08-01', { ...emptyActivity(), workMinutes: 600 }],
    ]);

    expect(personalBaseline(activity, '2026-09-22')).toEqual({
      periodDays: 28,
      activeDays: 2,
      avgDailyMinutes: 30,
      totalMinutes: 60,
    });
  });
});
