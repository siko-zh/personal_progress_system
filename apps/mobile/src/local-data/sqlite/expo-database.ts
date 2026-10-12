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
  return {
    ...executor,
    transaction: (task) => Platform.OS === 'web'
      ? database.withTransactionAsync(async () => { await task(executor); })
      : database.withExclusiveTransactionAsync(async (transaction) => {
          await task(createExecutor(transaction));
        }),
  };
}

export async function openExpoLocalDatabase(): Promise<LocalDatabase> {
  const database = await openDatabaseAsync(LOCAL_DATABASE_NAME);
  return adaptExpoDatabase(database);
}
