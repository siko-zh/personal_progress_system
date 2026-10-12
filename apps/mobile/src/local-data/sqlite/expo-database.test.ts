import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { adaptExpoDatabase } from './expo-database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

function rawDatabase(): {
  database: SQLiteDatabase;
  execAsync: jest.Mock;
  runAsync: jest.Mock;
  getFirstAsync: jest.Mock;
  getAllAsync: jest.Mock;
  transactionExecAsync: jest.Mock;
} {
  const execAsync = jest.fn(async () => undefined);
  const runAsync = jest.fn(async () => ({ changes: 1, lastInsertRowId: 7 }));
  const getFirstAsync = jest.fn(async () => ({ value: 'first' }));
  const getAllAsync = jest.fn(async () => [{ value: 'all' }]);
  const transactionExecAsync = jest.fn(async () => undefined);
  const transaction = {
    execAsync: transactionExecAsync,
    runAsync,
    getFirstAsync,
    getAllAsync,
  } as unknown as SQLiteDatabase;
  const withExclusiveTransactionAsync = jest.fn(
    async (task: (database: SQLiteDatabase) => Promise<void>) => task(transaction),
  );

  return {
    database: {
      execAsync,
      runAsync,
      getFirstAsync,
      getAllAsync,
      withExclusiveTransactionAsync,
    } as unknown as SQLiteDatabase,
    execAsync,
    runAsync,
    getFirstAsync,
    getAllAsync,
    transactionExecAsync,
  };
}

describe('Expo SQLite local database adapter', () => {
  it('serializes web batches and outside writes, and recovers after rollback', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'web');
    const raw = rawDatabase();
    const events: string[] = [];
    raw.database.withTransactionAsync = async (task) => {
      events.push('begin');
      try { await task(); events.push('commit'); }
      catch (error) { events.push('rollback'); throw error; }
    };
    raw.runAsync.mockImplementation(async (sql) => { events.push(sql); return { changes: 1, lastInsertRowId: 1 }; });
    try {
      const database = adaptExpoDatabase(raw.database);
      const failed = database.transaction(async (transaction) => {
        await transaction.run('inside');
        throw new Error('Batch failed');
      });
      const outside = database.run('outside');
      await expect(failed).rejects.toThrow('Batch failed');
      await outside;
      await database.transaction(async (transaction) => { await transaction.run('next'); });
      expect(events).toEqual(['begin', 'inside', 'rollback', 'outside', 'begin', 'next', 'commit']);
      expect(raw.database.withExclusiveTransactionAsync).not.toHaveBeenCalled();
    } finally { platform.restore(); }
  });
  it('binds query parameters and scopes transactions to the provided connection', async () => {
    const raw = rawDatabase();
    const database = adaptExpoDatabase(raw.database);

    await expect(database.run('INSERT INTO example VALUES (?)', ['value'])).resolves.toEqual({
      changes: 1,
      lastInsertRowId: 7,
    });
    await expect(database.first('SELECT * FROM example WHERE id = ?', [7])).resolves.toEqual({
      value: 'first',
    });
    await expect(database.all('SELECT * FROM example')).resolves.toEqual([{ value: 'all' }]);
    await database.transaction(async (transaction) => {
      await transaction.exec('UPDATE example SET value = NULL');
    });

    expect(raw.runAsync).toHaveBeenCalledWith('INSERT INTO example VALUES (?)', ['value']);
    expect(raw.getFirstAsync).toHaveBeenCalledWith('SELECT * FROM example WHERE id = ?', [7]);
    expect(raw.transactionExecAsync).toHaveBeenCalledWith('UPDATE example SET value = NULL');
    expect(raw.execAsync).not.toHaveBeenCalledWith('UPDATE example SET value = NULL');
  });
});
