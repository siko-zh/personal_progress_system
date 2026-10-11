export type LocalSqlValue = string | number | null | Uint8Array;

export type LocalSqlRunResult = {
  changes: number;
  lastInsertRowId: number;
};

export interface LocalSqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, parameters?: readonly LocalSqlValue[]): Promise<LocalSqlRunResult>;
  first<T>(sql: string, parameters?: readonly LocalSqlValue[]): Promise<T | null>;
  all<T>(sql: string, parameters?: readonly LocalSqlValue[]): Promise<T[]>;
}

export interface LocalDatabase extends LocalSqlExecutor {
  transaction(task: (transaction: LocalSqlExecutor) => Promise<void>): Promise<void>;
}
