export type BackupFile = { name: string; text: string };
export interface BackupFileTransfer {
  pick(): Promise<BackupFile | null>;
  save(name: string, text: string): Promise<void>;
}
