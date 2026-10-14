import {
  LOCAL_MIGRATIONS,
  LOCAL_SCHEMA_VERSION,
  migrateLocalDatabase,
  type LocalMigration,
} from './migrations';
import { RecordingLocalDatabase } from './test-database';
import { NodeSqliteLocalDatabase } from './testing/node-sqlite-database';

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
      { version: 4, name: 'create_local_habit_revisions' },
      { version: 5, name: 'link_tasks_to_goals' },
    ]);
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_workspace',
    );
    expect(database.statements.join('\n')).toContain(
      'CREATE TABLE IF NOT EXISTS local_habit_revisions',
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
    expect(database.statements).toContain(`PRAGMA user_version = ${LOCAL_SCHEMA_VERSION}`);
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

    LOCAL_MIGRATIONS.forEach((migration) =>
      database.seedMigration(migration.version, migration.name),
    );
    database.seedMigration(LOCAL_SCHEMA_VERSION + 1, 'future');
    await expect(migrateLocalDatabase(database)).rejects.toThrow(
      'newer than this app',
    );
  });

  it('upgrades an existing real SQLite database without touching recorded history', async () => {
    const database = new NodeSqliteLocalDatabase();
    const clock = () => '2026-10-01T08:00:00.000Z';
    await migrateLocalDatabase(database, LOCAL_MIGRATIONS.slice(0, 3), clock);
    await database.run(
      `INSERT INTO local_workspace (singleton_key, id, timezone, locale, created_at, updated_at)
       VALUES (1, 'workspace-1', 'Europe/Prague', 'ru', ?, ?)`,
      [clock(), clock()],
    );
    await database.run(
      `INSERT INTO local_work_sessions (
        id, workspace_id, started_at, ended_at, duration_minutes, focus_mode, focus_minutes,
        short_break_minutes, long_break_minutes, cycles_before_long_break, current_phase,
        phase_started_at, tracking_method, result_note, completion_status, created_at, updated_at
      ) VALUES ('session-1', 'workspace-1', ?, ?, 45, 'SIMPLE', 25, 5, 15, 4, 'FOCUS', ?,
        'MANUAL', 'Shipped', 'COMPLETED', ?, ?)`,
      ['2026-09-30T08:00:00.000Z', '2026-09-30T08:45:00.000Z', '2026-09-30T08:00:00.000Z', clock(), clock()],
    );

    const version = await migrateLocalDatabase(database, LOCAL_MIGRATIONS, clock);

    expect(version).toBe(LOCAL_SCHEMA_VERSION);
    expect(await database.first('PRAGMA user_version')).toEqual({
      user_version: LOCAL_SCHEMA_VERSION,
    });
    expect(
      await database.first('SELECT duration_minutes, result_note FROM local_work_sessions'),
    ).toEqual({ duration_minutes: 45, result_note: 'Shipped' });
    expect(await database.all('SELECT * FROM local_habit_revisions')).toEqual([]);
    database.close();
  });

  it('links schema-4 tasks and habits to the track of their legacy area (v5)', async () => {
    const database = new NodeSqliteLocalDatabase();
    const clock = () => '2026-10-14T08:00:00.000Z';
    await migrateLocalDatabase(database, LOCAL_MIGRATIONS.slice(0, 4), clock);
    const now = clock();
    await database.run(
      `INSERT INTO local_workspace (singleton_key, id, timezone, locale, created_at, updated_at)
       VALUES (1, 'workspace-1', 'Asia/Bishkek', 'ru', ?, ?)`,
      [now, now],
    );
    await database.run(
      `INSERT INTO local_goals (id, workspace_id, title, created_at, updated_at)
       VALUES ('goal-1', 'workspace-1', 'Java', ?, ?), ('goal-2', 'workspace-1', 'Diploma', ?, ?)`,
      [now, now, now, now],
    );
    await database.run(
      `INSERT INTO local_areas (id, workspace_id, goal_id, title, created_at, updated_at)
       VALUES ('area-1', 'workspace-1', 'goal-1', 'Spring', ?, ?)`,
      [now, now],
    );
    await database.run(
      `INSERT INTO local_habits (id, workspace_id, goal_id, area_id, title, created_at, updated_at)
       VALUES ('habit-area', 'workspace-1', NULL, 'area-1', 'Spring Boot', ?, ?),
              ('habit-direct', 'workspace-1', 'goal-2', NULL, 'Write chapter', ?, ?)`,
      [now, now, now, now],
    );
    await database.run(
      `INSERT INTO local_tasks (id, workspace_id, area_id, title, created_at, updated_at)
       VALUES ('task-area', 'workspace-1', 'area-1', 'Kafka consumer', ?, ?),
              ('task-free', 'workspace-1', NULL, 'Read a book', ?, ?)`,
      [now, now, now, now],
    );

    await migrateLocalDatabase(database, LOCAL_MIGRATIONS, clock);

    expect(await database.all('SELECT id, goal_id FROM local_tasks ORDER BY id')).toEqual([
      { id: 'task-area', goal_id: 'goal-1' },
      { id: 'task-free', goal_id: null },
    ]);
    expect(await database.all('SELECT id, goal_id FROM local_habits ORDER BY id')).toEqual([
      { id: 'habit-area', goal_id: 'goal-1' },
      { id: 'habit-direct', goal_id: 'goal-2' },
    ]);
    expect(await database.all('PRAGMA foreign_key_check')).toEqual([]);
    database.close();
  });
});
