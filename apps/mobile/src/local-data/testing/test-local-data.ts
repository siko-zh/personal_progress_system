import type { AppLocale } from '@/lib/locale-storage';

import { bootstrapLocalData, type LocalDataContext } from '../bootstrap';
import { NodeSqliteLocalDatabase } from './node-sqlite-database';

export type TestLocalDataOptions = {
  /** Fixed current instant; defaults to the real clock at creation time. */
  now?: string;
  timezone?: string;
  locale?: AppLocale;
  /** Create the single local workspace (default true). */
  workspace?: boolean;
  /** Mark onboarding as completed (default true). */
  onboarded?: boolean;
};

export type TestLocalData = LocalDataContext & {
  database: NodeSqliteLocalDatabase;
  now(): string;
  setNow(instant: string): void;
  advanceMinutes(minutes: number): void;
  /** Next ids handed to created records, e.g. `useIds('goal-1')`. */
  useIds(...ids: string[]): void;
};

/** Real-SQLite local data context for screen and read-model tests. */
export async function createTestLocalData(
  options: TestLocalDataOptions = {},
): Promise<TestLocalData> {
  let now = options.now ?? new Date().toISOString();
  let sequence = 0;
  const queuedIds: string[] = [];
  const database = new NodeSqliteLocalDatabase();
  const clock = () => now;
  const context = await bootstrapLocalData(async () => database, {
    migrationClock: clock,
    repositoryClock: clock,
    idFactory: () => {
      const queued = queuedIds.shift();
      if (queued) return queued;
      sequence += 1;
      return `local-${sequence}`;
    },
  });

  if (options.workspace !== false) {
    await context.repositories.workspace.create({
      timezone: options.timezone ?? 'UTC',
      locale: options.locale ?? 'en',
    });
    if (options.onboarded !== false) {
      await context.repositories.workspace.completeOnboarding();
    }
  }

  return {
    ...context,
    database,
    now: clock,
    setNow: (instant) => {
      now = new Date(instant).toISOString();
    },
    advanceMinutes: (minutes) => {
      now = new Date(Date.parse(now) + minutes * 60_000).toISOString();
    },
    useIds: (...ids) => {
      queuedIds.push(...ids);
    },
  };
}
