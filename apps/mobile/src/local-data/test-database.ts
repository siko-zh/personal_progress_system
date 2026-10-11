import type {
  LocalDatabase,
  LocalSqlExecutor,
  LocalSqlRunResult,
  LocalSqlValue,
} from './database';

type AppliedMigration = { version: number; name: string };

export class RecordingLocalDatabase implements LocalDatabase {
  readonly statements: string[] = [];
  readonly parameters: (readonly LocalSqlValue[])[] = [];
  transactionCount = 0;
  rollbackCount = 0;
  private appliedMigrations = new Map<number, string>();

  async exec(sql: string): Promise<void> {
    this.statements.push(sql.trim());
  }

  async run(
    sql: string,
    parameters: readonly LocalSqlValue[] = [],
  ): Promise<LocalSqlRunResult> {
    this.statements.push(sql.trim());
    this.parameters.push([...parameters]);

    if (sql.includes('INSERT INTO pps_schema_migrations')) {
      this.appliedMigrations.set(Number(parameters[0]), String(parameters[1]));
    }

    return { changes: 1, lastInsertRowId: 1 };
  }

  async first<T>(
    sql: string,
    parameters: readonly LocalSqlValue[] = [],
  ): Promise<T | null> {
    this.statements.push(sql.trim());
    this.parameters.push([...parameters]);

    if (sql.includes('FROM pps_schema_migrations WHERE version')) {
      const version = Number(parameters[0]);
      const name = this.appliedMigrations.get(version);
      return (name ? { version, name } : null) as T | null;
    }

    return null;
  }

  async all<T>(sql: string): Promise<T[]> {
    this.statements.push(sql.trim());
    if (sql.includes('FROM pps_schema_migrations')) {
      return [...this.appliedMigrations.entries()]
        .sort(([left], [right]) => left - right)
        .map(([version, name]) => ({ version, name })) as T[];
    }
    return [];
  }

  async transaction(task: (transaction: LocalSqlExecutor) => Promise<void>): Promise<void> {
    this.transactionCount += 1;
    const snapshot = new Map(this.appliedMigrations);
    try {
      await task(this);
    } catch (error) {
      this.appliedMigrations = snapshot;
      this.rollbackCount += 1;
      throw error;
    }
  }

  applied(): AppliedMigration[] {
    return [...this.appliedMigrations.entries()]
      .sort(([left], [right]) => left - right)
      .map(([version, name]) => ({ version, name }));
  }

  seedMigration(version: number, name: string): void {
    this.appliedMigrations.set(version, name);
  }
}
