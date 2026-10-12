import type {
  LocalDatabase,
  LocalSqlExecutor,
  LocalSqlRunResult,
  LocalSqlValue,
} from '../database';

type NodeSqliteStatement = {
  run(...parameters: LocalSqlValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...parameters: LocalSqlValue[]): unknown;
  all(...parameters: LocalSqlValue[]): unknown[];
};

type NodeSqliteDatabase = {
  exec(sql: string): void;
  prepare(sql: string): NodeSqliteStatement;
  close(): void;
};

declare const require: (moduleName: string) => unknown;

function openNodeSqlite(filename: string): NodeSqliteDatabase {
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (filename: string) => NodeSqliteDatabase;
  };
  return new DatabaseSync(filename);
}

function rowCopy<T>(row: unknown): T {
  // node:sqlite returns null-prototype objects; tests compare plain objects.
  return (row && typeof row === 'object' ? { ...(row as object) } : row) as T;
}

/**
 * Real SQLite (Node 22.5+ `node:sqlite`) behind the LocalDatabase port. Used
 * only by Jest so repository SQL, constraints, migrations and file reopen run for real.
 */
export class NodeSqliteLocalDatabase implements LocalDatabase {
  private readonly database: NodeSqliteDatabase;
  private queue: Promise<void> = Promise.resolve();
  failNextTransaction: Error | null = null;

  constructor(filename = ':memory:') {
    this.database = openNodeSqlite(filename);
  }

  async exec(sql: string): Promise<void> {
    this.database.exec(sql);
  }

  async run(sql: string, parameters: readonly LocalSqlValue[] = []): Promise<LocalSqlRunResult> {
    const result = this.database.prepare(sql).run(...parameters);
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  async first<T>(sql: string, parameters: readonly LocalSqlValue[] = []): Promise<T | null> {
    const row = this.database.prepare(sql).get(...parameters);
    return row === undefined ? null : rowCopy<T>(row);
  }

  async all<T>(sql: string, parameters: readonly LocalSqlValue[] = []): Promise<T[]> {
    return this.database.prepare(sql).all(...parameters).map((row) => rowCopy<T>(row));
  }

  /** Transactions are serialized like the exclusive native connection. */
  transaction(task: (transaction: LocalSqlExecutor) => Promise<void>): Promise<void> {
    const run = this.queue.then(() => this.runTransaction(task));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async runTransaction(
    task: (transaction: LocalSqlExecutor) => Promise<void>,
  ): Promise<void> {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      await task(this);
      if (this.failNextTransaction) {
        const failure = this.failNextTransaction;
        this.failNextTransaction = null;
        throw failure;
      }
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  close(): void {
    this.database.close();
  }
}
