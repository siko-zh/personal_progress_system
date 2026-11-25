import type { LocalDatabase, LocalSqlExecutor } from '../database';
import { createLocalId } from '../id';
import type { LocalBackupRepository } from '../backup/repository';
import { BACKUP_TABLES, BACKUP_TABLE_ORDER, BACKUP_TABLE_SCHEMAS, PROFILE_SCHEMA, WORKSPACE_SCHEMA, BackupError,
  type BackupRow, type BackupSnapshot, type BackupTable } from '../backup/schema';

async function assertNoActiveSession(database: LocalSqlExecutor): Promise<void> {
  if (await database.first("SELECT id FROM local_work_sessions WHERE completion_status = 'RUNNING' LIMIT 1")) {
    throw new BackupError('backup_active_session', 'Finish or abandon the active session before managing backups.');
  }
}

async function clearProductData(database: LocalSqlExecutor): Promise<void> {
  for (const table of [...BACKUP_TABLES].reverse()) await database.run(`DELETE FROM ${table}`);
  await database.run('DELETE FROM local_profile');
  await database.run('DELETE FROM local_workspace');
}

async function insertRow(database: LocalSqlExecutor, table: string, columns: string[], row: BackupRow): Promise<void> {
  await database.run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, columns.map((column) => row[column]));
}

export class SqliteLocalBackupRepository implements LocalBackupRepository {
  constructor(private readonly database: LocalDatabase, private readonly clock: () => string) {}

  async snapshot(themeMode: BackupSnapshot['workspace']['theme_mode']): Promise<BackupSnapshot> {
    let snapshot: BackupSnapshot | undefined;
    await this.database.transaction(async (transaction) => {
      await assertNoActiveSession(transaction);
      const record = await transaction.first<BackupSnapshot['workspace']['record']>(`SELECT ${Object.keys(WORKSPACE_SCHEMA.shape).join(', ')} FROM local_workspace WHERE singleton_key = 1`);
      const profile = await transaction.first<BackupSnapshot['workspace']['profile']>(`SELECT ${Object.keys(PROFILE_SCHEMA.shape).join(', ')} FROM local_profile`);
      if (!record || !profile) throw new BackupError('invalid_backup', 'The local workspace could not be read.');
      const domain_data = {} as Record<BackupTable, BackupRow[]>;
      for (const table of BACKUP_TABLES) {
        domain_data[table] = await transaction.all<BackupRow>(
          `SELECT ${Object.keys(BACKUP_TABLE_SCHEMAS[table].shape).join(', ')} FROM ${table} ORDER BY ${BACKUP_TABLE_ORDER[table]}`,
        );
      }
      snapshot = { workspace: { record, profile, theme_mode: themeMode }, domain_data };
    });
    return snapshot!;
  }

  async replace(snapshot: BackupSnapshot): Promise<void> {
    await this.database.transaction(async (transaction) => {
      await assertNoActiveSession(transaction);
      await clearProductData(transaction);
      await insertRow(transaction, 'local_workspace', Object.keys(WORKSPACE_SCHEMA.shape), snapshot.workspace.record);
      await insertRow(transaction, 'local_profile', Object.keys(PROFILE_SCHEMA.shape), snapshot.workspace.profile);
      for (const table of BACKUP_TABLES) {
        const columns = Object.keys(BACKUP_TABLE_SCHEMAS[table].shape);
        for (const row of snapshot.domain_data[table]) await insertRow(transaction, table, columns, row);
      }
      if ((await transaction.all('PRAGMA foreign_key_check')).length) throw new BackupError('invalid_backup', 'The backup contains invalid relationships.');
    });
  }

  async deleteAll(): Promise<void> {
    await this.database.transaction(async (transaction) => {
      await assertNoActiveSession(transaction);
      const current = await transaction.first<{ timezone: string; locale: 'en' | 'ru' }>('SELECT timezone, locale FROM local_workspace WHERE singleton_key = 1');
      await clearProductData(transaction);
      const now = this.clock();
      const workspaceId = createLocalId();
      await insertRow(transaction, 'local_workspace', Object.keys(WORKSPACE_SCHEMA.shape), {
        singleton_key: 1, id: workspaceId, timezone: current?.timezone ?? 'UTC', locale: current?.locale ?? 'en', onboarding_completed_at: null, created_at: now, updated_at: now,
      });
      await insertRow(transaction, 'local_profile', Object.keys(PROFILE_SCHEMA.shape), {
        workspace_id: workspaceId, display_name: null, planning_mode: null, preferred_feedback_style: null, default_session_minutes: null, minimum_session_minutes: null, created_at: now, updated_at: now,
      });
    });
  }
}
