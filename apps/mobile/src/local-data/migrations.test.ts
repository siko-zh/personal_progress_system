import { LOCAL_SCHEMA_VERSION, migrateLocalDatabase, type LocalMigration } from './migrations';
import { RecordingLocalDatabase } from './test-database';

describe('local database migrations', () => {
  it('creates the workspace schema and records the current version', async () => {
    const database = new RecordingLocalDatabase();

    const version = await migrateLocalDatabase(
      database,
      undefined,
      () => '2026-10-11T10:00:00.000Z',
    );

    expect(version).toBe(LOCAL_SCHEMA_VERSION);
    expect(database.applied()).toEqual([
      { version: 1, name: 'create_local_workspace_and_profile' },
      { version: 2, name: 'create_local_planning_entities' },
      { version: 3, name: 'create_local_tracking_and_history' },
    ]);
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_workspace',
    );
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_profile',
    );
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_tasks',
    );
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_work_sessions',
    );
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_habit_entries',
    );
    expect(database.statements.join('\n')).toContain(
      'WHERE completion_status = \'RUNNING\'',
    );
    expect(database.statements).toContain('PRAGMA user_version = 3');
  });

  it('applies ordered migrations once and resumes idempotently', async () => {
    const database = new RecordingLocalDatabase();
    const applied: number[] = [];
    const migrations: readonly LocalMigration[] = [
      { version: 1, name: 'first', up: async () => void applied.push(1) },
      { version: 2, name: 'second', up: async () => void applied.push(2) },
    ];

    await migrateLocalDatabase(database, migrations);
    await migrateLocalDatabase(database, migrations);

    expect(applied).toEqual([1, 2]);
    expect(database.transactionCount).toBe(2);
    expect(database.applied()).toEqual([
      { version: 1, name: 'first' },
      { version: 2, name: 'second' },
    ]);
  });

  it('rolls back the failed migration without losing prior versions', async () => {
    const database = new RecordingLocalDatabase();
    const migrations: readonly LocalMigration[] = [
      { version: 1, name: 'first', up: async () => undefined },
      {
        version: 2,
        name: 'broken',
        up: async () => {
          throw new Error('migration failed');
        },
      },
    ];

    await expect(migrateLocalDatabase(database, migrations)).rejects.toThrow(
      'migration failed',
    );
    expect(database.applied()).toEqual([{ version: 1, name: 'first' }]);
    expect(database.rollbackCount).toBe(1);
  });

  it('rejects gaps and databases newer than the application', async () => {
    const database = new RecordingLocalDatabase();
    const invalidPlan: readonly LocalMigration[] = [
      { version: 1, name: 'first', up: async () => undefined },
      { version: 3, name: 'third', up: async () => undefined },
    ];

    await expect(migrateLocalDatabase(database, invalidPlan)).rejects.toThrow(
      'expected 2, got 3',
    );

    database.seedMigration(1, 'create_local_workspace_and_profile');
    database.seedMigration(2, 'create_local_planning_entities');
    database.seedMigration(3, 'create_local_tracking_and_history');
    database.seedMigration(4, 'future');
    await expect(migrateLocalDatabase(database)).rejects.toThrow(
      'newer than this app',
    );
  });
});
