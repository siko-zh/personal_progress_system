import type { LocalHabit, LocalTask } from '@/local-data/planning';
import type { LocalHabitEntry, LocalWorkSession } from '@/local-data/tracking';
import { useLocaleStore } from '@/store/locale';
import { DEFAULT_NOTIFICATION_SETTINGS, type NotificationSettings } from '@/store/notification-settings';
import { isQuietTime, planNotifications, type NotificationPlanInput } from './plan-notifications';

// Thursday; UTC keeps local and stored times equal unless a test says otherwise.
const NOW = '2026-10-15T12:00:00.000Z';

function settings(patch: Partial<NotificationSettings> = {}): NotificationSettings {
  return { ...DEFAULT_NOTIFICATION_SETTINGS, planStart: true, focusEnd: true, ...patch };
}

function task(id: string, start: string, patch: Partial<LocalTask> = {}): LocalTask {
  const scheduledEnd = new Date(Date.parse(start) + 45 * 60_000).toISOString();
  return { id, title: id, status: 'TODO', scheduledStart: start, scheduledEnd, ...patch } as LocalTask;
}

function session(patch: Partial<LocalWorkSession> = {}): LocalWorkSession {
  return {
    id: 's1',
    title: 'Deep work',
    habitTitle: null,
    taskTitle: null,
    status: 'RUNNING',
    focusMode: 'SIMPLE',
    plannedMinutes: 25,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    currentPhase: 'FOCUS',
    startedAt: '2026-10-15T11:50:00.000Z',
    phaseStartedAt: '2026-10-15T11:50:00.000Z',
    phaseElapsedSeconds: 0,
    focusedSeconds: 0,
    pausedAt: null,
    ...patch,
  } as LocalWorkSession;
}

function habit(id: string, patch: Partial<LocalHabit> = {}): LocalHabit {
  return { id, title: id, active: true, frequencyType: 'DAILY', frequencyConfig: null, ...patch } as LocalHabit;
}

function entry(habitId: string, localDate: string, status: LocalHabitEntry['status'] = 'DONE'): LocalHabitEntry {
  return { habitId, localDate, status } as LocalHabitEntry;
}

function full(input: Partial<NotificationPlanInput>) {
  return planNotifications({
    settings: settings(),
    now: NOW,
    timezone: 'UTC',
    tasks: [],
    session: null,
    habits: [],
    entries: [],
    ...input,
  });
}

const plan = (input: Partial<NotificationPlanInput>) => full(input).upcoming;

const ids = (input: Partial<NotificationPlanInput>) => plan(input).map((item) => item.id);

describe('planNotifications', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'ru' }));

  it('announces an open action 10 minutes before and opens its focus screen', () => {
    expect(plan({ tasks: [task('a b', '2026-10-15T14:00:00.000Z', { title: 'Чтение' })] })).toEqual([
      {
        id: 'plan:a b',
        kind: 'PLAN_START',
        at: '2026-10-15T13:50:00.000Z',
        title: 'Чтение',
        body: 'Через 10 минут · 14:00–14:45',
        url: '/focus/new?taskId=a%20b',
      },
    ]);
  });

  it('skips settled, unscheduled and passed actions, and everything when switched off', () => {
    const tasks = [
      task('done', '2026-10-15T14:00:00.000Z', { status: 'COMPLETED' }),
      task('skipped', '2026-10-15T15:00:00.000Z', { status: 'SKIPPED' }),
      task('busy', '2026-10-15T16:00:00.000Z', { status: 'IN_PROGRESS' }),
      task('none', '2026-10-15T16:00:00.000Z', { scheduledStart: null }),
      task('passed', '2026-10-15T12:10:00.000Z'),
      task('open', '2026-10-15T17:00:00.000Z'),
    ];
    expect(ids({ tasks })).toEqual(['plan:open']);
    expect(ids({ tasks, settings: settings({ planStart: false }) })).toEqual([]);
  });

  it('ends a simple session after the rest of its planned time', () => {
    const [item] = plan({ session: session({ plannedMinutes: 30, focusedSeconds: 600 }) });
    expect(item).toMatchObject({
      id: 'focus:s1',
      at: '2026-10-15T12:10:00.000Z',
      title: 'Время фокуса вышло',
      body: 'Deep work · 30 мин',
      url: '/session',
    });
    expect(plan({ session: session({ title: null }) })[0].body).toBe('Можно завершить сессию');
  });

  it('says nothing for a paused, overdue, open-ended session or a switched-off kind', () => {
    expect(ids({ session: session({ pausedAt: NOW }) })).toEqual([]);
    expect(ids({ session: session({ plannedMinutes: null }) })).toEqual([]);
    expect(ids({ session: session({ plannedMinutes: 5 }) })).toEqual([]);
    expect(ids({ session: session({ status: 'COMPLETED' }) })).toEqual([]);
    expect(ids({ session: session(), settings: settings({ focusEnd: false }) })).toEqual([]);
  });

  it('follows the current Pomodoro phase', () => {
    const focus = plan({ session: session({ focusMode: 'POMODORO', plannedMinutes: null, phaseElapsedSeconds: 300 }) });
    expect(focus[0]).toMatchObject({ at: '2026-10-15T12:10:00.000Z', body: 'Deep work · 25 мин' });
    const rest = plan({
      session: session({ focusMode: 'POMODORO', currentPhase: 'LONG_BREAK', phaseStartedAt: NOW }),
    });
    expect(rest[0]).toMatchObject({
      at: '2026-10-15T12:15:00.000Z',
      title: 'Перерыв закончился',
      body: 'Можно вернуться к фокусу',
    });
  });

  it('treats quiet hours as [start, end), across midnight, and equal bounds as none', () => {
    const night = { quietStart: '22:00', quietEnd: '08:00' };
    expect(['21:59', '22:00', '03:00', '07:59', '08:00'].map((time) => isQuietTime(time, night))).toEqual([
      false, true, true, true, false,
    ]);
    expect(isQuietTime('13:30', { quietStart: '13:00', quietEnd: '14:00' })).toBe(true);
    expect(isQuietTime('14:00', { quietStart: '13:00', quietEnd: '14:00' })).toBe(false);
    expect(isQuietTime('09:00', { quietStart: '09:00', quietEnd: '09:00' })).toBe(false);
  });

  it('drops quiet-hour items but never the end of focus', () => {
    const tasks = [task('late', '2026-10-15T23:00:00.000Z')];
    expect(ids({ tasks })).toEqual([]);
    expect(ids({ session: session({ plannedMinutes: 30 }), settings: settings({ quietStart: '00:00', quietEnd: '23:59' }) }))
      .toEqual(['focus:s1']);
  });

  it('limits a local day: evening first, passed reminders included, focus free', () => {
    const tasks = [
      // Shown already today, whatever happened to it since.
      task('shown', '2026-10-15T09:00:00.000Z', { status: 'COMPLETED' }),
      task('b', '2026-10-15T15:00:00.000Z'),
      task('a', '2026-10-15T14:00:00.000Z'),
      task('tomorrow', '2026-10-16T14:00:00.000Z'),
    ];
    const input = { tasks, habits: [habit('h')], session: session() };
    const since = '2026-10-15T00:00:00.000Z';
    const result = ids({ ...input, settings: settings({ eveningHabits: true, dailyLimit: 3, planStartSince: since }) });
    expect(result.slice(0, 4)).toEqual(['focus:s1', 'plan:a', 'evening:2026-10-15', 'plan:tomorrow']);
    expect(result).not.toContain('plan:b');
    expect(ids({ tasks, settings: settings({ dailyLimit: 1, planStartSince: since }) })).toEqual(['plan:tomorrow']);
  });

  it('does not count starts passed before the kind was switched on, or done ahead of time', () => {
    const later = task('later', '2026-10-15T15:00:00.000Z');
    const morning = ['07', '08', '09'].map((hour) => task(hour, `2026-10-15T${hour}:00:00.000Z`));
    const atNoon = settings({ dailyLimit: 1, planStartSince: NOW });
    expect(ids({ tasks: [...morning, later], settings: atNoon })).toEqual(['plan:later']);
    expect(ids({ tasks: [...morning, later], settings: settings({ dailyLimit: 1 }) })).toEqual(['plan:later']);

    const early = settings({ dailyLimit: 1, planStartSince: '2026-10-15T00:00:00.000Z' });
    const done = (completedAt: string) => [
      task('done', '2026-10-15T09:00:00.000Z', { status: 'COMPLETED', completedAt }),
      later,
    ];
    expect(ids({ tasks: done('2026-10-15T08:00:00.000Z'), settings: early })).toEqual(['plan:later']);
    expect(ids({ tasks: done('2026-10-15T09:30:00.000Z'), settings: early })).toEqual([]);
  });

  it('treats an action with a running or paused session as begun', () => {
    const tasks = [
      task('mine', '2026-10-15T14:00:00.000Z'),
      task('habit-today', '2026-10-15T15:00:00.000Z', { habitId: 'h' }),
      task('habit-tomorrow', '2026-10-16T15:00:00.000Z', { habitId: 'h' }),
      task('other', '2026-10-15T16:00:00.000Z', { habitId: null }),
    ];
    const starts = (patch: Partial<LocalWorkSession>) =>
      ids({ tasks, session: session({ plannedMinutes: null, ...patch }) });
    expect(starts({ taskId: 'mine', habitId: null })).toEqual([
      'plan:habit-today',
      'plan:other',
      'plan:habit-tomorrow',
    ]);
    expect(starts({ taskId: null, habitId: 'h', pausedAt: NOW })).toEqual([
      'plan:mine',
      'plan:other',
      'plan:habit-tomorrow',
    ]);
    expect(full({ tasks, session: session({ taskId: 'mine' }) }).relevant).not.toContain('plan:mine');
  });

  it('keeps relevant only what is due, open and switched on', () => {
    const all = settings({ eveningHabits: true });
    const input = {
      settings: all,
      tasks: [
        task('passed', '2026-10-15T09:00:00.000Z'),
        task('done', '2026-10-15T10:00:00.000Z', { status: 'COMPLETED' as const }),
      ],
      habits: [habit('h')],
      session: session({ plannedMinutes: 10 }),
    };
    expect(full(input).relevant).toEqual(['plan:passed', 'focus:s1', 'evening:2026-10-15']);
    expect(
      full({ ...input, session: session({ status: 'COMPLETED' }), entries: [entry('h', '2026-10-15')] }).relevant,
    ).toEqual(['plan:passed']);
    expect(full({ ...input, settings: { ...all, planStart: false } }).relevant).toEqual(['focus:s1', 'evening:2026-10-15']);
    expect(full({ ...input, settings: { ...all, focusEnd: false } }).relevant).toEqual(['plan:passed', 'evening:2026-10-15']);
    expect(full({ ...input, settings: { ...all, eveningHabits: false } }).relevant).toEqual(['plan:passed', 'focus:s1']);
  });

  it('drops the card of an action moved later, but not one that is just due', () => {
    expect(full({ tasks: [task('a', '2026-10-15T18:00:00.000Z')] }).relevant).toEqual([]);
    // 30 seconds before the notification time.
    expect(full({ tasks: [task('a', '2026-10-15T12:10:30.000Z')] }).relevant).toEqual(['plan:a']);
  });

  it('drops the focus card when the next phase starts, and keeps it through a pause', () => {
    const rest = session({ focusMode: 'POMODORO', currentPhase: 'SHORT_BREAK', phaseStartedAt: NOW });
    expect(full({ session: rest }).relevant).toEqual([]);
    expect(full({ session: session({ plannedMinutes: 5, pausedAt: NOW }) }).relevant).toEqual(['focus:s1']);
    expect(full({ session: session({ plannedMinutes: null }) }).relevant).toEqual(['focus:s1']);
  });
  it('counts a passed evening reminder against the limit', () => {
    const result = ids({
      now: '2026-10-15T20:30:00.000Z',
      tasks: [task('a', '2026-10-15T21:00:00.000Z')],
      habits: [habit('h')],
      entries: [entry('h', '2026-10-15')],
      settings: settings({ eveningHabits: true, dailyLimit: 1 }),
    });
    expect(result).not.toContain('plan:a');
  });

  it('names the open habits of each of 7 days in the evening', () => {
    const habits = ['Чтение', 'Спорт', 'Вода', 'Сон', 'Дневник'].map((title) => habit(title));
    const result = plan({ habits, entries: [entry('Спорт', '2026-10-15', 'SKIPPED')], settings: settings({ eveningHabits: true }) });
    expect(result).toHaveLength(7);
    expect(result[0]).toMatchObject({
      id: 'evening:2026-10-15',
      at: '2026-10-15T20:00:00.000Z',
      title: 'Привычки на сегодня',
      body: 'Ещё открыты: Чтение, Вода, Сон и ещё 1',
      url: '/',
    });
    expect(result[6].id).toBe('evening:2026-10-21');
  });

  it('asks only on days a habit is due', () => {
    const evening = settings({ eveningHabits: true });
    const mondays = habit('m', { frequencyType: 'TIMES_PER_WEEK', frequencyConfig: '{"times":1,"days":[1]}' });
    expect(ids({ habits: [mondays], settings: evening })).toEqual(['evening:2026-10-19']);
    // Twice a week, met on Monday and Tuesday: quiet until the next week starts.
    const twice = habit('w', { frequencyType: 'TIMES_PER_WEEK', frequencyConfig: '{"times":2}' });
    const entries = [entry('w', '2026-10-12'), entry('w', '2026-10-13', 'MINIMUM')];
    expect(ids({ habits: [twice], entries, settings: evening })).toEqual([
      'evening:2026-10-19',
      'evening:2026-10-20',
      'evening:2026-10-21',
    ]);
    expect(ids({ habits: [habit('off', { active: false })], settings: evening })).toEqual([]);
    expect(ids({ habits: [habit('h')], entries: [entry('h', '2026-10-15')], settings: evening })).not.toContain(
      'evening:2026-10-15',
    );
  });

  it('keeps the local evening time across a DST change and drops it in quiet hours', () => {
    const input = {
      now: '2026-10-24T08:00:00.000Z',
      timezone: 'Europe/Berlin',
      habits: [habit('h')],
      settings: settings({ eveningHabits: true }),
    };
    expect(plan(input).slice(0, 2).map((item) => item.at)).toEqual([
      '2026-10-24T18:00:00.000Z',
      '2026-10-25T19:00:00.000Z',
    ]);
    expect(ids({ ...input, settings: settings({ eveningHabits: true, eveningTime: '22:00' }) })).toEqual([]);
  });
});
