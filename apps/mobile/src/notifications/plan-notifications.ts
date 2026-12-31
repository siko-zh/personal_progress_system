import { t } from '@/lib/i18n';
import { habitDueOn } from '@/local-data/habit-frequency';
import type { LocalHabit, LocalTask } from '@/local-data/planning';
import { countsAsHabitProgress } from '@/local-data/progress/activity';
import { addDays, localDateOf, localTimeOf, zonedDateTimeToUtc } from '@/local-data/time';
import type { LocalHabitEntry, LocalWorkSession } from '@/local-data/tracking';
import { phaseMinutes } from '@/local-data/tracking-state';
import type { NotificationSettings } from '@/store/notification-settings';

export type PlannedNotification = {
  id: string;
  kind: 'PLAN_START' | 'FOCUS_END' | 'EVENING_HABITS';
  at: string;
  title: string;
  body: string;
  url: string;
};

export type NotificationPlanInput = {
  settings: NotificationSettings;
  now: string;
  timezone: string;
  /** Scheduled actions of the 7 local days from today, any status. */
  tasks: readonly LocalTask[];
  session: LocalWorkSession | null;
  habits: readonly LocalHabit[];
  /** Entries since the start of today's week and month, for the quotas. */
  entries: readonly LocalHabitEntry[];
};

export const PLAN_DAYS = 7;
const PLAN_LEAD_MS = 10 * 60_000;
/** A sync just before the due time must not remove the card being shown. */
const SHOWN_SLACK_MS = 60_000;
const NAMED_HABITS = 3;

/** Whether a local "HH:mm" falls into [quietStart, quietEnd); equal bounds mean none. */
export function isQuietTime(
  time: string,
  { quietStart, quietEnd }: Pick<NotificationSettings, 'quietStart' | 'quietEnd'>,
): boolean {
  if (quietStart === quietEnd) return false;
  return quietStart < quietEnd
    ? time >= quietStart && time < quietEnd
    : time >= quietStart || time < quietEnd;
}

function focusEnd(session: LocalWorkSession): PlannedNotification | null {
  if (session.pausedAt !== null) return null;
  const pomodoro = session.focusMode === 'POMODORO';
  const minutes = pomodoro ? phaseMinutes(session.currentPhase, session) : session.plannedMinutes;
  if (!minutes) return null;
  const done = pomodoro ? session.phaseElapsedSeconds : session.focusedSeconds;
  const at = Date.parse(session.phaseStartedAt ?? session.startedAt) + (minutes * 60 - done) * 1000;
  const isBreak = pomodoro && session.currentPhase !== 'FOCUS';
  const name = session.title ?? session.habitTitle ?? session.taskTitle;
  return {
    id: `focus:${session.id}`,
    kind: 'FOCUS_END',
    at: new Date(at).toISOString(),
    title: isBreak ? t('Break is over') : t('Focus time is up'),
    body: isBreak
      ? t('You can return to focus')
      : name
        ? t('{{0}} · {{1}} min', name, minutes)
        : t('You can finish the session'),
    url: '/session',
  };
}

export type NotificationPlan = {
  /** What to schedule: strictly future items, earliest first. */
  upcoming: PlannedNotification[];
  /** Ids whose card may stay in the shade; other shown cards are dismissed. */
  relevant: string[];
};

/** What the phone should show in the next days (spec §23.1). */
export function planNotifications(input: NotificationPlanInput): NotificationPlan {
  const { settings, timezone, tasks, habits, entries } = input;
  const now = Date.parse(input.now);
  const today = localDateOf(now, timezone);
  const isFuture = (item: PlannedNotification) => Date.parse(item.at) > now;
  const isAudible = (item: PlannedNotification) => !isQuietTime(localTimeOf(item.at, timezone), settings);

  const session = input.session?.status === 'RUNNING' ? input.session : null;
  // Starting a session leaves the task TODO, so the session tells that the action has begun.
  const open = tasks.filter(
    (task) =>
      task.status === 'TODO' &&
      task.scheduledStart !== null &&
      !(
        session &&
        (session.taskId === task.id ||
          (Boolean(task.habitId) &&
            task.habitId === session.habitId &&
            localDateOf(task.scheduledStart, timezone) === today))
      ),
  );
  const openIds = new Set(open.map((task) => `plan:${task.id}`));
  const completedAt = new Map(tasks.map((task) => [`plan:${task.id}`, task.completedAt]));
  /** Whether a passed start was most likely announced: after switching on, and not yet done. */
  const wasShown = (item: PlannedNotification) => {
    if (!settings.planStartSince || Date.parse(item.at) < Date.parse(settings.planStartSince)) return false;
    // shortcut: a habit block marked ahead of time has no completedAt and counts; keep mark times if the limit feels tight.
    const done = completedAt.get(item.id);
    return !done || Date.parse(done) >= Date.parse(item.at);
  };

  const starts: PlannedNotification[] = !settings.planStart
    ? []
    : tasks
        .filter((task) => task.scheduledStart !== null)
        .map((task) => {
          const start = localTimeOf(task.scheduledStart!, timezone);
          const range = task.scheduledEnd ? `${start}–${localTimeOf(task.scheduledEnd, timezone)}` : start;
          return {
            id: `plan:${task.id}`,
            kind: 'PLAN_START' as const,
            at: new Date(Date.parse(task.scheduledStart!) - PLAN_LEAD_MS).toISOString(),
            title: task.title,
            body: t('In 10 minutes · {{0}}', range),
            url: `/focus/new?taskId=${encodeURIComponent(task.id)}`,
          };
        })
        .filter(isAudible)
        .sort((left, right) => left.at.localeCompare(right.at));
  const evenings: PlannedNotification[] = [];
  /** Days whose evening reminder holds a place in the daily limit. */
  const eveningDays = new Set<string>();
  let openToday = false;
  for (let offset = 0; offset < PLAN_DAYS; offset += 1) {
    const date = addDays(today, offset);
    const due = habits.filter(
      (habit) =>
        habit.active &&
        habitDueOn(
          habit,
          date,
          new Set(
            entries
              .filter((entry) => entry.habitId === habit.id && countsAsHabitProgress(entry))
              .map((entry) => entry.localDate),
          ),
        ),
    );
    const unmarked = due.filter(
      (habit) => !entries.some((entry) => entry.habitId === habit.id && entry.localDate === date),
    );
    if (offset === 0) openToday = unmarked.length > 0;
    if (!settings.eveningHabits) continue;
    const names = unmarked.slice(0, NAMED_HABITS).map((habit) => habit.title).join(', ');
    const rest = unmarked.length - NAMED_HABITS;
    const item: PlannedNotification = {
      id: `evening:${date}`,
      kind: 'EVENING_HABITS',
      at: zonedDateTimeToUtc(date, settings.eveningTime, timezone),
      title: t("Today's habits"),
      body: t('Still open: {{0}}', rest > 0 ? `${names} ${t('and {{0}} more', rest)}` : names),
      url: '/',
    };
    if (!isAudible(item)) continue;
    // A past reminder was most likely shown already, whatever got marked since.
    if (isFuture(item) ? unmarked.length > 0 : due.length > 0) eveningDays.add(date);
    if (isFuture(item) && unmarked.length > 0) evenings.push(item);
  }

  const used = new Map<string, number>([...eveningDays].map((date) => [date, 1]));
  const take = (item: PlannedNotification) => {
    const date = localDateOf(item.at, timezone);
    const count = used.get(date) ?? 0;
    used.set(date, count + 1);
    return count < settings.dailyLimit;
  };
  // shortcut: starts dropped by the limit and an evening reminder switched on after its time also hold
  // a place until the day ends; record what was actually shown if the limit gets in the way.
  for (const item of starts) if (!isFuture(item) && wasShown(item)) take(item);
  const planned = starts.filter((item) => isFuture(item) && openIds.has(item.id) && take(item));

  const focus = settings.focusEnd && session ? focusEnd(session) : null;

  const isDue = (at: number) => at <= now + SHOWN_SLACK_MS;
  const relevant = [
    // A card of a start moved later is stale until the new time comes.
    ...(settings.planStart ? open : [])
      .filter((task) => isDue(Date.parse(task.scheduledStart!) - PLAN_LEAD_MS))
      .map((task) => `plan:${task.id}`),
    // No computable end (paused, open-ended): the card stays.
    ...(settings.focusEnd && session && (!focus || isDue(Date.parse(focus.at))) ? [`focus:${session.id}`] : []),
    ...(settings.eveningHabits && openToday ? [`evening:${today}`] : []),
  ];
  return {
    upcoming: [...planned, ...evenings, ...(focus && isFuture(focus) ? [focus] : [])].sort((left, right) =>
      left.at.localeCompare(right.at),
    ),
    relevant,
  };
}
