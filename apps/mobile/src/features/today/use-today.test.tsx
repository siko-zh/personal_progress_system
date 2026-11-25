import { renderHook } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { createTestQueryClient } from '@/testing/render';
import { nextTodayRefetchMs, useTodayDashboard } from './use-today';
import type { DashboardTodayDto, PlanItemDto } from './types';

const item = (endsAt: string, state: PlanItemDto['state'] = 'open'): PlanItemDto => ({
  taskId: endsAt,
  habitId: null,
  goalId: null,
  title: 't',
  startsAt: '2026-09-22T09:00:00.000Z',
  endsAt,
  startLabel: '',
  endLabel: '',
  state,
  trackTitle: null,
  trackColor: null,
  minutes: null,
  minimumMinutes: null,
});

const dashboard = (now: string, plan: PlanItemDto[]) =>
  ({ date: '2026-09-22', now, timezone: 'UTC', plan }) as unknown as DashboardTodayDto;

describe('nextTodayRefetchMs', () => {
  it('waits for the earliest end of an open block, plus a second', () => {
    const data = dashboard('2026-09-22T09:30:00.000Z', [
      item('2026-09-22T09:40:00.000Z'),
      item('2026-09-22T09:35:00.000Z'),
      item('2026-09-22T09:32:00.000Z', 'done'),
      item('2026-09-22T09:20:00.000Z'),
    ]);
    const now = Date.parse(data.now);
    expect(nextTodayRefetchMs(data, now, now)).toBe(5 * 60_000 + 1_000);
  });

  it('waits for midnight in the profile timezone when no block is open', () => {
    // 20:55 UTC is 23:55 in Moscow (UTC+3): the day ends at 21:00 UTC.
    const data = { ...dashboard('2026-09-22T20:55:00.000Z', []), timezone: 'Europe/Moscow', date: '2026-09-22' };
    const now = Date.parse(data.now);
    expect(nextTodayRefetchMs(data, now, now)).toBe(5 * 60_000 + 1_000);
  });

  it('measures from the current moment: after refocus a missed boundary refetches at once', () => {
    const data = dashboard('2026-09-22T09:30:00.000Z', [item('2026-09-22T09:40:00.000Z')]);
    const updatedAt = Date.parse('2026-09-22T09:30:00.000Z');
    // away for 40 minutes: the block ended 30 minutes ago
    expect(nextTodayRefetchMs(data, updatedAt, updatedAt + 40 * 60_000)).toBe(5_000);
    // away for 4 minutes: 6 minutes left, plus a second
    expect(nextTodayRefetchMs(data, updatedAt, updatedAt + 4 * 60_000)).toBe(6 * 60_000 + 1_000);
  });

  it('waits for midnight on spring-forward midnight DST dates and ignores stale dates (TZ001)', () => {
    // 03:55 UTC is 23:55 CLT on 2026-09-05 in Santiago; clocks jump at 00:00 -> 01:00 CLST (04:00 UTC).
    const beforeDstMidnight = {
      ...dashboard('2026-09-06T03:55:00.000Z', []),
      timezone: 'America/Santiago',
      date: '2026-09-05',
    };
    const beforeNow = Date.parse(beforeDstMidnight.now);
    expect(nextTodayRefetchMs(beforeDstMidnight, beforeNow, beforeNow)).toBe(5 * 60_000 + 1_000);
    // a midnight already behind data.now (stale date) must not give the 5 s clamp
    const stale = { ...dashboard('2026-09-22T23:00:00.000Z', []), date: '2026-09-21' };
    const staleNow = Date.parse(stale.now);
    expect(nextTodayRefetchMs(stale, staleNow, staleNow)).toBe(30 * 60_000);
  });

  it('is false without data', () => {
    expect(nextTodayRefetchMs(undefined)).toBe(false);
  });

  it('clamps to 5 seconds and 30 minutes', () => {
    expect(nextTodayRefetchMs(dashboard('2026-09-22T09:30:00.000Z', [item('2026-09-22T09:30:01.000Z')]))).toBe(5_000);
    expect(nextTodayRefetchMs(dashboard('2026-09-22T09:30:00.000Z', [item('2026-09-22T18:00:00.000Z')]))).toBe(30 * 60_000);
  });
});

describe('useTodayDashboard', () => {
  const refetchIntervalOf = async (live?: boolean) => {
    const client = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    await renderHook(() => useTodayDashboard(live === undefined ? undefined : { live }), { wrapper });
    return client.getQueryCache().find({ queryKey: ['dashboard', 'today'] })?.observers[0]?.options.refetchInterval;
  };

  it('does not poll on session screens or an unfocused Today', async () => {
    expect(await refetchIntervalOf()).toBe(false);
    expect(await refetchIntervalOf(false)).toBe(false);
  });

  it('polls on a focused Today', async () => {
    expect(await refetchIntervalOf(true)).toEqual(expect.any(Function));
  });
});
