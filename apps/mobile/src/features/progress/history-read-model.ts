import type { LocalDataContext } from '@/local-data/bootstrap';
import { countsAsCompletedSession, countsAsHabitProgress, isActiveDay } from '@/local-data/progress/activity';
import { allocateTime } from '@/local-data/progress/allocation';
import { loadEvidence, localToday, requireWorkspace } from '@/local-data/progress/evidence';
import { addDays, addMonths, daysBetween, localDateOf } from '@/local-data/time';
import type { LocalWorkSession } from '@/local-data/tracking';
import type { HistoryDto, HistoryRangeParam } from './use-history';

function rangeStart(range: HistoryRangeParam, today: string, workspaceStart: string): string {
  switch (range) {
    case 'SIX_MONTHS':
      return addMonths(today, -6);
    case 'TWELVE_MONTHS':
      return addMonths(today, -12);
    case 'ALL':
      return workspaceStart;
    default:
      return addMonths(today, -3);
  }
}

/** Average productive day of the first half of the range vs the second half. */
function baseline(
  sessions: readonly LocalWorkSession[],
  timezone: string,
  from: string,
  to: string,
): HistoryDto['baseline'] {
  const halfDays = Math.max(1, Math.floor((daysBetween(from, to) + 1) / 2));
  const pivot = addDays(from, halfDays);
  const minutesByDay = new Map<string, number>();
  for (const session of sessions) {
    const day = localDateOf(session.startedAt, timezone);
    minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + (session.durationMinutes ?? 0));
  }
  let thenSum = 0;
  let thenDays = 0;
  let nowSum = 0;
  let nowDays = 0;
  for (const [day, minutes] of minutesByDay) {
    if (day < pivot) {
      thenSum += minutes;
      thenDays += 1;
    } else {
      nowSum += minutes;
      nowDays += 1;
    }
  }
  return {
    thenAvgMinutes: thenDays === 0 ? 0 : thenSum / thenDays,
    nowAvgMinutes: nowDays === 0 ? 0 : nowSum / nowDays,
  };
}

const ALL_HISTORY_FLOOR = '2000-01-01';

/** Local equivalent of the former `GET /progress/history`. */
export async function loadHistory(
  context: LocalDataContext,
  range: HistoryRangeParam = 'THREE_MONTHS',
): Promise<HistoryDto> {
  const workspace = await requireWorkspace(context);
  const to = await localToday(context);
  const workspaceStart = localDateOf(workspace.createdAt, workspace.timezone);
  const clampedStart = workspaceStart < to ? workspaceStart : to;
  const loadFrom = range === 'ALL' ? ALL_HISTORY_FLOOR : rangeStart(range, to, clampedStart);
  const evidence = await loadEvidence(context, { from: loadFrom, to });
  const { sources, timezone } = evidence;
  const from =
    range === 'ALL'
      ? evidence.historyStart < clampedStart
        ? evidence.historyStart
        : clampedStart
      : loadFrom;
  const inRange = (date: string) => date >= from && date <= to;
  const sessions = sources.sessions.filter(
    (session) => countsAsCompletedSession(session) && inRange(localDateOf(session.startedAt, timezone)),
  );
  const completedTasks = sources.tasks.filter((task) => {
    if (task.status !== 'COMPLETED' || !task.completedAt) return false;
    return inRange(localDateOf(task.completedAt, timezone));
  });

  let activeDays = 0;
  for (const [date, daily] of evidence.activity) {
    if (inRange(date) && isActiveDay(daily)) activeDays += 1;
  }

  return {
    range,
    from,
    to,
    workMinutes: sessions.reduce((total, session) => total + (session.durationMinutes ?? 0), 0),
    activeDays,
    sessions: sessions.length,
    tasksCompleted: completedTasks.length,
    habitsLogged: sources.entries.filter((entry) => countsAsHabitProgress(entry) && inRange(entry.localDate)).length,
    resultsRecorded: sessions.filter((session) => session.resultNote?.trim()).length,
    byArea: allocateTime(sources, evidence.goals, timezone, from, to),
    baseline: baseline(sessions, timezone, from, to),
  };
}
