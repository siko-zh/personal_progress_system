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

export async function openExpoLocalDatabase(): Promise<LocalDatabase> {
  const database = await openDatabaseAsync(LOCAL_DATABASE_NAME);
  return adaptExpoDatabase(database);
}
