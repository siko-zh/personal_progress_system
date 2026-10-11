import { bootstrapLocalData } from './bootstrap';
import { LOCAL_SCHEMA_VERSION } from './migrations';
import { RecordingLocalDatabase } from './test-database';

describe('local data bootstrap', () => {
  it('configures SQLite before migrations and exposes typed repositories', async () => {
    const database = new RecordingLocalDatabase();
    const openDatabase = jest.fn(async () => database);

    const context = await bootstrapLocalData(openDatabase, {
      idFactory: () => 'workspace-id',
      migrationClock: () => '2026-10-11T10:00:00.000Z',
      repositoryClock: () => '2026-10-11T10:00:00.000Z',
    });

    expect(openDatabase).toHaveBeenCalledTimes(1);
    expect(database.statements.slice(0, 2)).toEqual([
      'PRAGMA journal_mode = WAL',
      'PRAGMA foreign_keys = ON',
    ]);
    expect(context.schemaVersion).toBe(LOCAL_SCHEMA_VERSION);
    expect(context.clock()).toBe('2026-10-11T10:00:00.000Z');
    expect(context.repositories.workspace).toEqual(
      expect.objectContaining({ create: expect.any(Function), get: expect.any(Function) }),
    );
    expect(context.repositories.planning).toEqual(
      expect.objectContaining({ createGoal: expect.any(Function), listTasks: expect.any(Function) }),
    );
    expect(context.repositories.tracking).toEqual(
      expect.objectContaining({
        startSession: expect.any(Function),
        listHabitEntries: expect.any(Function),
      }),
    );
  });
});
