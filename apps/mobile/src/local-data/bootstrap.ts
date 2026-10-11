import type { LocalDatabase } from './database';
import { migrateLocalDatabase, type LocalMigration } from './migrations';
import { SqliteLocalPlanningRepository } from './sqlite/sqlite-planning-repository';
import { SqliteLocalTrackingRepository } from './sqlite/sqlite-tracking-repository';
import { SqliteLocalWorkspaceRepository } from './sqlite/sqlite-workspace-repository';
import type { LocalClock, LocalIdFactory } from './id';
import type { LocalTodayProvider } from './tracking';
import type { LocalDataRepositories } from './workspace';

export type LocalDataContext = {
  database: LocalDatabase;
  repositories: LocalDataRepositories;
  schemaVersion: number;
};

export type LocalDatabaseOpener = () => Promise<LocalDatabase>;

export type BootstrapLocalDataOptions = {
  migrations?: readonly LocalMigration[];
  migrationClock?: LocalClock;
  repositoryClock?: LocalClock;
  idFactory?: LocalIdFactory;
  today?: LocalTodayProvider;
};

export async function bootstrapLocalData(
  openDatabase: LocalDatabaseOpener,
  options: BootstrapLocalDataOptions = {},
): Promise<LocalDataContext> {
  const database = await openDatabase();
  await database.exec('PRAGMA journal_mode = WAL');
  await database.exec('PRAGMA foreign_keys = ON');

  const schemaVersion = await migrateLocalDatabase(
    database,
    options.migrations,
    options.migrationClock,
  );

  const repositoryDependencies = {
    clock: options.repositoryClock,
    idFactory: options.idFactory,
  };
  const planning = new SqliteLocalPlanningRepository(database, repositoryDependencies);

  return {
    database,
    repositories: {
      workspace: new SqliteLocalWorkspaceRepository(database, repositoryDependencies),
      planning,
      tracking: new SqliteLocalTrackingRepository(database, {
        ...repositoryDependencies,
        today: options.today,
      }),
    },
    schemaVersion,
  };
}
