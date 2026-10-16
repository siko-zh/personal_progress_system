import { openDatabaseAsync, type SQLiteDatabase, type SQLiteBindValue } from 'expo-sqlite';
import { Platform } from 'react-native';

import type {
  LocalDatabase,
  LocalSqlExecutor,
  LocalSqlRunResult,
  LocalSqlValue,
} from '../database';

export const LOCAL_DATABASE_NAME = 'pps.db';

function bindValues(parameters: readonly LocalSqlValue[]): SQLiteBindValue[] {
  return [...parameters];
}

function createExecutor(database: SQLiteDatabase): LocalSqlExecutor {
  return {
    exec: (sql) => database.execAsync(sql),
    run: async (sql, parameters = []) => {
      const result = await database.runAsync(sql, bindValues(parameters));
      return result satisfies LocalSqlRunResult;
    },
    first: <T>(sql: string, parameters: readonly LocalSqlValue[] = []) =>
      database.getFirstAsync<T>(sql, bindValues(parameters)),
    all: <T>(sql: string, parameters: readonly LocalSqlValue[] = []) =>
      database.getAllAsync<T>(sql, bindValues(parameters)),
  };
}

export function adaptExpoDatabase(database: SQLiteDatabase): LocalDatabase {
  const executor = createExecutor(database);
  if (Platform.OS === 'web') {
    // Web shares a single connection and has no exclusive transaction API.
    // Queue all outside operations so no unrelated write joins a batch transaction.
    let queue = Promise.resolve();
    const enqueue = <T>(operation: () => Promise<T>): Promise<T> => {
      const result = queue.then(operation);
      queue = result.then(() => undefined, () => undefined);
      return result;
    };
    return {
      exec: (sql) => enqueue(() => executor.exec(sql)),
      run: (sql, parameters) => enqueue(() => executor.run(sql, parameters)),
      first: <T>(sql: string, parameters: readonly LocalSqlValue[] = []) => enqueue(() => executor.first<T>(sql, parameters)),
      all: <T>(sql: string, parameters: readonly LocalSqlValue[] = []) => enqueue(() => executor.all<T>(sql, parameters)),
      transaction: (task) => enqueue(() => database.withTransactionAsync(async () => { await task(executor); })),
    };
  }
  return {
    ...executor,
    transaction: (task) => database.withExclusiveTransactionAsync(async (transaction) => {
      await task(createExecutor(transaction));
    }),
  };
}

/** The Web Locks API surface this module needs (`navigator.locks`). */
export type DatabaseLockManager = {
  request(
    name: string,
    options: { signal?: AbortSignal },
    callback: () => Promise<unknown>,
  ): Promise<unknown>;
};

export class LocalDataInUseError extends Error {
  readonly code = 'local_data_in_use';

  constructor() {
    super('Personal Progress is already open in another tab.');
    this.name = 'LocalDataInUseError';
  }
}

const DATABASE_LOCK_NAME = 'pps-local-database';
let heldLock: Promise<void> | null = null;

/**
 * Web only. expo-sqlite keeps the OPFS files of its AccessHandlePoolVFS for
 * the whole life of its worker, and Chrome may freeze a page we navigated
 * away from in the back/forward cache with that worker still alive, so the
 * next page cannot open the database. Holding a Web Lock for the page's life
 * fixes this: when the next page asks for the lock, Chrome evicts the frozen
 * page and its worker. A live tab keeps the lock, and waiting for it ends in
 * a clear "open in another tab" error instead of an obscure open failure.
 */
export function holdDatabaseLock(
  locks: DatabaseLockManager | undefined,
  waitMs = 4000,
): Promise<void> {
  if (!locks) return Promise.resolve();
  heldLock ??= new Promise<void>((resolve, reject) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), waitMs);
    locks
      .request(DATABASE_LOCK_NAME, { signal: controller.signal }, () => {
        clearTimeout(timer);
        resolve();
        // Released only when the page itself goes away.
        return new Promise<never>(() => {});
      })
      .catch(() => {
        clearTimeout(timer);
        heldLock = null;
        reject(new LocalDataInUseError());
      });
  });
  return heldLock;
}

/** The evicted page's worker may still be releasing the OPFS files for a moment. */
async function openWithRetry(attempts = 5, delayMs = 250): Promise<SQLiteDatabase> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await openDatabaseAsync(LOCAL_DATABASE_NAME);
    } catch (error) {
      if (attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
}

export async function openExpoLocalDatabase(): Promise<LocalDatabase> {
  if (Platform.OS !== 'web') return adaptExpoDatabase(await openDatabaseAsync(LOCAL_DATABASE_NAME));
  const locks = (globalThis as { navigator?: { locks?: DatabaseLockManager } }).navigator?.locks;
  await holdDatabaseLock(locks);
  return adaptExpoDatabase(await openWithRetry());
}
