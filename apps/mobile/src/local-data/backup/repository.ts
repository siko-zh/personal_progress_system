import type { BackupSnapshot } from './schema';

/** Full-snapshot persistence port; import is replacement, never merge or a replay of UI mutations. */
export interface LocalBackupRepository {
  snapshot(themeMode: BackupSnapshot['workspace']['theme_mode']): Promise<BackupSnapshot>;
  replace(snapshot: BackupSnapshot): Promise<void>;
  deleteAll(): Promise<void>;
}
