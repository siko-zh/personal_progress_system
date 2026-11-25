import { createTestLocalData } from '../testing/test-local-data';
import { addDays, mondayOf } from '../time';
import {
  calculateTrackStreak,
  loadTrackStreaks,
  planStreakNormChange,
  updateTrackStreakNorm,
} from './track-streak';

const GOAL_ID = 'goal-chess';

function norm(effectiveWeek: string, weeklyNorm: number | null, goalId = GOAL_ID) {
  return { goalId, effectiveWeek, weeklyNorm };
}

/** Returns `count` dates (Mon..Mon+count-1) inside the week starting on Monday `weekStart`. */
function workWeek(weekStart: string, count: number): string[] {
  const dates: string[] = [];
  for (let offset = 0; offset < count; offset += 1) dates.push(addDays(weekStart, offset));
  return dates;
}

describe('calculateTrackStreak (spec §5.4.1)', () => {
  it('returns disabled streak when norm is unset or null («Без стрика»)', () => {
    const activeDates = new Set(['2026-10-12', '2026-10-13', '2026-10-14']);
    const none = calculateTrackStreak({ goalId: GOAL_ID, activeDates, norms: [], today: '2026-10-14' });
    expect(none).toMatchObject({
      enabled: false,
      status: 'off',
      configuredNorm: null,
      effectiveNorm: null,
      streakDays: 0,
      recordDays: 0,
      startedOn: null,
      freezesHeld: 0,
      currentWeek: null,
      recentWeeks: [],
    });

    const turnedOff = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates,
      norms: [norm('2026-10-05', 3), norm('2026-10-12', null)],
      today: '2026-10-14',
    });
    expect(turnedOff.enabled).toBe(false);
    expect(turnedOff.status).toBe('off');
    expect(turnedOff.streakDays).toBe(0);
    expect(turnedOff.recordDays).toBe(0);
  });

  it('caps the first week norm by remaining days including the start day (Fri → 3, Sat → 2, Sun → 1)', () => {
    // Track enabled Mon 2026-10-12 with norm 3.
    const norms = [norm('2026-10-12', 3)];

    // Before any work on Saturday 2026-10-17: 2 days left → target 2, not started yet.
    const satBefore = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set(),
      norms,
      today: '2026-10-17',
    });
    expect(satBefore).toMatchObject({
      enabled: true,
      status: 'not_started',
      configuredNorm: 3,
      effectiveNorm: 2,
      streakDays: 0,
      isFirstWeek: true,
    });
    expect(satBefore.currentWeek).toMatchObject({
      doneDays: 0,
      targetDays: 2,
      daysLeft: 2,
      atRisk: false,
    });

    // Worked Sat + Sun (2 days): passes first week even though raw norm is 3.
    const monAfterSatStart = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set(['2026-10-17', '2026-10-18']),
      norms,
      today: '2026-10-19',
    });
    expect(monAfterSatStart).toMatchObject({
      status: 'active',
      streakDays: 3, // Sat 17, Sun 18, Mon 19
      recordDays: 3,
      startedOn: '2026-10-17',
      isFirstWeek: false,
      effectiveNorm: 3,
    });
    expect(monAfterSatStart.recentWeeks.at(-2)).toMatchObject({
      weekStart: '2026-10-12',
      status: 'met',
      doneDays: 2,
      targetDays: 2,
    });

    // Started Friday 2026-10-16 with norm 3 → requires all 3 remaining days (Fri, Sat, Sun).
    const monAfterFriMissed = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set(['2026-10-16', '2026-10-17']),
      norms,
      today: '2026-10-19',
    });
    expect(monAfterFriMissed.status).toBe('ended');
    expect(monAfterFriMissed.streakDays).toBe(0);
    expect(monAfterFriMissed.recordDays).toBe(0);
    expect(monAfterFriMissed.recentWeeks.at(-2)).toMatchObject({
      weekStart: '2026-10-12',
      status: 'missed',
      doneDays: 2,
      targetDays: 3,
    });

    // Started Sunday 2026-10-18 with norm 5 → requires 1 day (Sun), passes!
    const monAfterSunStart = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set(['2026-10-18']),
      norms: [norm('2026-10-12', 5)],
      today: '2026-10-19',
    });
    expect(monAfterSunStart).toMatchObject({
      status: 'active',
      streakDays: 2, // Sun 18, Mon 19
      startedOn: '2026-10-18',
      effectiveNorm: 5,
      isFirstWeek: false,
    });
  });

  it('counts calendar days including rest days and builds the 7-day current week strip', () => {
    const streak = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set(['2026-10-12']), // Monday only
      norms: [norm('2026-10-12', 3)],
      today: '2026-10-16', // Friday
    });

    expect(streak.streakDays).toBe(5); // Mon, Tue, Wed, Thu, Fri
    expect(streak.startedOn).toBe('2026-10-12');
    expect(streak.currentWeek?.days.map((day) => day.state)).toEqual([
      'done',
      'rest',
      'rest',
      'rest',
      'today',
      'future',
      'future',
    ]);
    expect(streak.currentWeek).toMatchObject({
      doneDays: 1,
      targetDays: 3,
      remainingNeeded: 2,
      daysLeft: 3,
      doneToday: false,
      atRisk: true, // needed 2 > 0 and 3 - 2 = 1 <= 1
    });
  });

  it('applies norm changes from the current week (with mid-week cap) without rewriting past weeks', () => {
    // Week 1 (Oct 5): norm 2, worked 2 days → MET.
    // Week 2 (Oct 12): on Saturday Oct 17 (1 day already done Mon Oct 12), norm raised 2 → 5.
    const planned = planStreakNormChange({
      existingNorms: [norm('2026-10-05', 2)],
      localDate: '2026-10-17', // Saturday (2 days left: Sat, Sun)
      weeklyNorm: 5,
      doneDaysBeforeToday: 1,
    });
    expect(planned).toEqual({
      fromWeek: '2026-10-12',
      entries: [
        { effectiveWeek: '2026-10-12', weeklyNorm: 3 }, // min(5, 1 + 2)
        { effectiveWeek: '2026-10-19', weeklyNorm: 5 },
      ],
    });

    const norms = [
      norm('2026-10-05', 2),
      ...planned.entries.map((entry) => norm(entry.effectiveWeek, entry.weeklyNorm)),
    ];
    const activeDates = new Set(['2026-10-05', '2026-10-07', '2026-10-12']);

    // On Saturday Oct 17: configured norm shows 5, effective target for this week is 3, past week 1 still met!
    const saturday = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates,
      norms,
      today: '2026-10-17',
    });
    expect(saturday).toMatchObject({
      status: 'active',
      configuredNorm: 5,
      effectiveNorm: 3,
      streakDays: 13, // Oct 5..Oct 17
      isFirstWeek: false,
    });
    expect(saturday.recentWeeks.at(-2)).toMatchObject({
      weekStart: '2026-10-05',
      status: 'met',
      doneDays: 2,
      targetDays: 2,
    });

    // Worked Sat & Sun (total 3 days in Oct 12 week): week 2 passes under capped norm 3; next week uses 5.
    const nextMonday = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set([...activeDates, '2026-10-17', '2026-10-18']),
      norms,
      today: '2026-10-19',
    });
    expect(nextMonday).toMatchObject({
      status: 'active',
      configuredNorm: 5,
      effectiveNorm: 5,
      streakDays: 15,
    });
    expect(nextMonday.recentWeeks.at(-2)).toMatchObject({
      weekStart: '2026-10-12',
      status: 'met',
      doneDays: 3,
      targetDays: 3,
    });

    // Raising norm on Sunday when already behind the old norm never lowers this week's target below the old norm.
    const sundayRaiseBehind = planStreakNormChange({
      existingNorms: [norm('2026-10-05', 3)],
      localDate: '2026-10-18', // Sunday, 1 day left
      weeklyNorm: 5,
      doneDaysBeforeToday: 1, // max achievable 2 < old norm 3 → keep 3 this week, 5 next week
    });
    expect(sundayRaiseBehind.entries).toEqual([
      { effectiveWeek: '2026-10-12', weeklyNorm: 3 },
      { effectiveWeek: '2026-10-19', weeklyNorm: 5 },
    ]);

    // Lowering norm mid-week applies immediately and clears future scheduled norms.
    const lowered = planStreakNormChange({
      existingNorms: norms,
      localDate: '2026-10-17',
      weeklyNorm: 2,
      doneDaysBeforeToday: 1,
    });
    expect(lowered).toEqual({
      fromWeek: '2026-10-12',
      entries: [{ effectiveWeek: '2026-10-12', weeklyNorm: 2 }],
    });
  });

  it('earns +1 freeze per 4 consecutive met weeks (capped at 2), auto-spends on a miss, and preserves record on end', () => {
    const startWeek = '2026-08-03'; // Monday
    const norms = [norm(startWeek, 3)];
    const dates = new Set<string>();

    // Weeks 0..3 (4 met weeks) → earns 1st freeze.
    for (let w = 0; w < 4; w += 1) {
      for (const date of workWeek(addDays(startWeek, w * 7), 3)) dates.add(date);
    }
    const after4 = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: dates,
      norms,
      today: addDays(startWeek, 4 * 7), // Monday of week 4
    });
    expect(after4).toMatchObject({
      status: 'active',
      streakDays: 29, // 28 days + Monday
      freezesHeld: 1,
      weeksTowardNextFreeze: 0,
      weeksUntilNextFreeze: 4,
    });

    // Weeks 4..7 (4 more met weeks) → earns 2nd freeze; weeks 8..11 → still capped at 2!
    for (let w = 4; w < 12; w += 1) {
      for (const date of workWeek(addDays(startWeek, w * 7), 3)) dates.add(date);
    }
    const after12 = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: dates,
      norms,
      today: addDays(startWeek, 12 * 7),
    });
    expect(after12).toMatchObject({
      status: 'active',
      freezesHeld: 2,
      weeksTowardNextFreeze: 0,
      weeksUntilNextFreeze: 0,
    });

    // Week 12 missed (1 day < 3) → spends 1 freeze (1 left), streak continues.
    dates.add(addDays(startWeek, 12 * 7));
    // Week 13 missed (0 days) → spends last freeze (0 left), streak continues.
    const afterTwoMisses = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: dates,
      norms,
      today: addDays(startWeek, 14 * 7),
    });
    expect(afterTwoMisses).toMatchObject({
      status: 'active',
      streakDays: 14 * 7 + 1,
      freezesHeld: 0,
      weeksUntilNextFreeze: 4,
    });
    expect(afterTwoMisses.recentWeeks.slice(-3).map((week) => week.status)).toEqual([
      'frozen',
      'frozen',
      'current',
    ]);

    // Week 14 missed (0 days) with 0 freezes → streak ends! Record preserved at 14 * 7 = 98 days.
    const afterBurn = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: dates,
      norms,
      today: addDays(startWeek, 15 * 7 + 1), // Tuesday of week 15, no work yet
    });
    expect(afterBurn).toMatchObject({
      enabled: true,
      status: 'ended',
      streakDays: 0,
      recordDays: 98,
      startedOn: null,
      freezesHeld: 0,
      isFirstWeek: true,
    });
    expect(afterBurn.recentWeeks.slice(-4).map((week) => week.status)).toEqual([
      'frozen',
      'frozen',
      'missed',
      'current',
    ]);
    expect(afterBurn.currentWeek?.atRisk).toBe(false);

    // Logging work on Wednesday of week 15 starts a fresh streak while keeping recordDays = 98.
    const restartDate = addDays(startWeek, 15 * 7 + 2);
    dates.add(restartDate);
    const restarted = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: dates,
      norms,
      today: restartDate,
    });
    expect(restarted).toMatchObject({
      status: 'active',
      streakDays: 1,
      recordDays: 98,
      startedOn: restartDate,
      isFirstWeek: true,
      freezesHeld: 0,
    });
  });

  it('builds the 8-week history strip matching the StreakPanel sequence and evaluates atRisk accurately', () => {
    // 7 past weeks: met, met, frozen, met, met, met, met + current week (1/3 on Friday).
    // Need 4 met weeks before the frozen week so a freeze is earned first.
    const w0 = '2026-08-03';
    const norms = [norm(w0, 3)];
    const dates = new Set<string>();
    // Weeks 0..3: 4 met → earns 1 freeze. Weeks 4..5: 2 met (first 2 visible cells).
    for (const w of [0, 1, 2, 3, 4, 5]) {
      for (const date of workWeek(addDays(w0, w * 7), 3)) dates.add(date);
    }
    // Week 6: missed → frozen! Freezes back to 0.
    // Weeks 7..10: 4 met → earns 1 freeze back, counter resets to 0.
    for (const w of [7, 8, 9, 10]) {
      for (const date of workWeek(addDays(w0, w * 7), 3)) dates.add(date);
    }
    // Week 11 (current): Monday done, today is Friday.
    const currentWeek = addDays(w0, 11 * 7);
    dates.add(currentWeek);

    const friday = addDays(currentWeek, 4);
    const result = calculateTrackStreak({ goalId: GOAL_ID, activeDates: dates, norms, today: friday });
    expect(result.freezesHeld).toBe(1);
    expect(result.weeksUntilNextFreeze).toBe(4);
    expect(result.recentWeeks.map((week) => week.status)).toEqual([
      'met',
      'met',
      'frozen',
      'met',
      'met',
      'met',
      'met',
      'current',
    ]);
    expect(result.recentWeeks.at(-1)).toMatchObject({ doneDays: 1, targetDays: 3 });
    expect(result.currentWeek?.atRisk).toBe(true);

    // Logging work today hides atRisk immediately until risk returns.
    const afterToday = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set([...dates, friday]),
      norms,
      today: friday,
    });
    expect(afterToday.currentWeek?.doneToday).toBe(true);
    expect(afterToday.currentWeek?.atRisk).toBe(false);

    // Sunday with 1 day left, 2 needed, 0 freezes: unsavable → atRisk is false (no futile pressure).
    const unsavable = calculateTrackStreak({
      goalId: GOAL_ID,
      activeDates: new Set([currentWeek]),
      norms: [norm(currentWeek, 3)],
      today: addDays(currentWeek, 6), // Sunday
    });
    expect(unsavable.currentWeek).toMatchObject({
      daysLeft: 1,
      remainingNeeded: 2,
      canSaveWithWork: false,
      atRisk: false,
    });
  });

  it('respects workspace timezone day/week boundaries and unified track activity (sessions, tasks, habits)', async () => {
    // 2026-10-18T20:00:00.000Z is:
    // - Monday 2026-10-19 01:00 in Asia/Almaty (UTC+5) → next week!
    // - Sunday 2026-10-18 16:00 in America/New_York (UTC-4) → completes week 2026-10-12!
    const boundaryInstant = '2026-10-18T20:00:00.000Z';

    const almaty = await createTestLocalData({
      now: '2026-10-19T12:00:00.000Z',
      timezone: 'Asia/Almaty',
    });
    const newYork = await createTestLocalData({
      now: '2026-10-19T12:00:00.000Z',
      timezone: 'America/New_York',
    });

    try {
      for (const data of [almaty, newYork]) {
        const track = await data.repositories.planning.createGoal({ title: 'Chess' });
        const habit = await data.repositories.planning.createHabit({
          goalId: track.id,
          title: 'Tactics',
          measurementType: 'BOOLEAN',
          frequencyType: 'DAILY',
        });
        const task = await data.repositories.planning.createTask({
          goalId: track.id,
          title: 'Endgame study',
        });
        await data.repositories.planning.setGoalStreakNorm(track.id, '2026-10-12', 3);

        // Day 1 (Tue Oct 13): MINIMUM habit check-in counts as track activity.
        await data.repositories.tracking.upsertHabitEntry({
          habitId: habit.id,
          localDate: '2026-10-13',
          status: 'MINIMUM',
        });
        // SKIPPED habit on Wed Oct 14 must NOT count.
        await data.repositories.tracking.upsertHabitEntry({
          habitId: habit.id,
          localDate: '2026-10-14',
          status: 'SKIPPED',
          skipReason: 'TIRED',
        });
        // Day 2 (Thu Oct 15): completed task counts as track activity.
        await data.repositories.planning.updateTask(task.id, {
          status: 'COMPLETED',
          completedAt: '2026-10-15T12:00:00.000Z',
        });
        // Day 3 (boundary instant): Sun Oct 18 in New York, Mon Oct 19 in Almaty.
        await data.repositories.tracking.createManualSession({
          taskId: task.id,
          startedAt: boundaryInstant,
          durationMinutes: 25,
        });
      }

      const nyGoal = (await newYork.repositories.planning.listGoals())[0]!;
      const nyStreak = (await loadTrackStreaks(newYork, nyGoal.id)).get(nyGoal.id)!;
      expect(nyStreak).toMatchObject({
        status: 'active',
        startedOn: '2026-10-13',
        streakDays: 7, // Oct 13..Oct 19
        isFirstWeek: false,
      });
      expect(nyStreak.recentWeeks.at(-2)).toMatchObject({
        weekStart: '2026-10-12',
        status: 'met',
        doneDays: 3,
        targetDays: 3,
      });

      const almatyGoal = (await almaty.repositories.planning.listGoals())[0]!;
      const almatyStreak = (await loadTrackStreaks(almaty, almatyGoal.id)).get(almatyGoal.id)!;
      // In Almaty the boundary session landed on Mon Oct 19: week Oct 12 only had 2/3 days → missed,
      // and Mon Oct 19 starts a fresh 1-day streak!
      expect(almatyStreak).toMatchObject({
        status: 'active',
        startedOn: '2026-10-19',
        streakDays: 1,
        isFirstWeek: true,
      });
      expect(almatyStreak.recentWeeks.at(-2)).toMatchObject({
        weekStart: '2026-10-12',
        status: 'missed',
        doneDays: 2,
        targetDays: 3,
      });
    } finally {
      almaty.database.close();
      newYork.database.close();
    }
  });

  it('persists mid-week norm updates atomically via updateTrackStreakNorm', async () => {
    // Saturday 2026-10-17 in UTC (2 days left: Sat, Sun).
    const data = await createTestLocalData({ now: '2026-10-17T10:00:00.000Z', timezone: 'UTC' });
    try {
      const track = await data.repositories.planning.createGoal({ title: 'Java' });
      const habit = await data.repositories.planning.createHabit({
        goalId: track.id,
        title: 'Practice',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 30,
      });
      // Worked Monday Oct 12 earlier this week.
      await data.repositories.tracking.upsertHabitEntry({
        habitId: habit.id,
        localDate: '2026-10-12',
        status: 'DONE',
        value: 30,
      });

      const norms = await updateTrackStreakNorm(data, track.id, 5);
      expect(norms).toEqual([
        { goalId: track.id, effectiveWeek: mondayOf('2026-10-17'), weeklyNorm: 3 },
        { goalId: track.id, effectiveWeek: '2026-10-19', weeklyNorm: 5 },
      ]);

      const streak = (await loadTrackStreaks(data, track.id)).get(track.id)!;
      expect(streak).toMatchObject({
        enabled: true,
        configuredNorm: 5,
        effectiveNorm: 3,
        streakDays: 6, // Oct 12..Oct 17
      });

      // Turning streak off clears norms when there was no prior week history.
      expect(await updateTrackStreakNorm(data, track.id, null)).toEqual([]);
      expect((await loadTrackStreaks(data, track.id)).get(track.id)?.enabled).toBe(false);
    } finally {
      data.database.close();
    }
  });
});
