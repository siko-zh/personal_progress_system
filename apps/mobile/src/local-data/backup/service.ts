import { LOCAL_SCHEMA_VERSION } from '../migrations';
import type { LocalBackupRepository } from './repository';
import { BACKUP_SCHEMA, BACKUP_SCHEMA_V4, LEGACY_V4_DATABASE_SCHEMA_VERSION, MAX_BACKUP_BYTES, BackupError, backupCounts,
  canonicalJson, upgradeV4Document, validateBackupRelations,
  type BackupDocument, type BackupPayload, type BackupSnapshot } from './schema';

export type BackupDigest = (text: string) => Promise<string>;
export type BackupPreview = { document: BackupDocument; counts: BackupDocument['integrity']['counts']; totalRecords: number };

function assertSafeSize(text: string): void {
  let bytes = 0;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && text.charCodeAt(index + 1) >= 0xdc00 && text.charCodeAt(index + 1) <= 0xdfff) { bytes += 4; index += 1; }
    else bytes += 3;
    if (bytes > MAX_BACKUP_BYTES) throw new BackupError('invalid_backup', 'The backup exceeds the safe file size.');
  }
}

export class LocalBackupService {
  constructor(private readonly repository: LocalBackupRepository, private readonly digest: BackupDigest, private readonly clock: () => string) {}

  async export(appVersion: string, themeMode: BackupSnapshot['workspace']['theme_mode']): Promise<string> {
    const snapshot = await this.repository.snapshot(themeMode);
    validateBackupRelations(snapshot);
    const payload: BackupPayload = { format: 'pps-backup', schema_version: 1, database_schema_version: LOCAL_SCHEMA_VERSION,
      exported_at: this.clock(), app_version: appVersion, ...snapshot };
    const document: BackupDocument = { ...payload, integrity: { algorithm: 'SHA-256', checksum: await this.digest(canonicalJson(payload)), counts: backupCounts(snapshot) } };
    BACKUP_SCHEMA.parse(document);
    const text = JSON.stringify(document, null, 2);
    assertSafeSize(text);
    return text;
  }

  async preview(text: string): Promise<BackupPreview> {
    assertSafeSize(text);
    let input: unknown;
    try { input = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new BackupError('invalid_backup', 'Choose a valid PPS JSON backup.'); }
    // Files from database schema 4 are verified as written, then upgraded in memory.
    const legacy = (input as { database_schema_version?: unknown } | null)?.database_schema_version === LEGACY_V4_DATABASE_SCHEMA_VERSION;
    const parsed = legacy ? BACKUP_SCHEMA_V4.safeParse(input) : BACKUP_SCHEMA.safeParse(input);
    if (!parsed.success) throw new BackupError('invalid_backup', 'The backup format or schema is not supported. No data was changed.');
    const verified = parsed.data as BackupDocument;
    const { integrity, ...payload } = verified;
    if (await this.digest(canonicalJson(payload)) !== integrity.checksum || canonicalJson(backupCounts(verified)) !== canonicalJson(integrity.counts)) {
      throw new BackupError('backup_integrity', 'The backup integrity check failed. No data was changed.');
    }
    const document = legacy ? upgradeV4Document(parsed.data as Parameters<typeof upgradeV4Document>[0]) : verified;
    validateBackupRelations(document);
    return { document, counts: integrity.counts, totalRecords: Object.values(integrity.counts).reduce((sum, count) => sum + count, 0) };
  }

  async restore(text: string, confirmed: boolean): Promise<BackupSnapshot['workspace']> {
    if (!confirmed) throw new BackupError('backup_confirmation', 'Confirm replacement of the local data first.');
    // Validate again, not a mutable preview object supplied by a screen.
    const preview = await this.preview(text);
    await this.repository.replace(preview.document);
    return preview.document.workspace;
  }

  async deleteAll(confirmed: boolean): Promise<void> {
    if (!confirmed) throw new BackupError('backup_confirmation', 'Confirm deletion of the local data first.');
    await this.repository.deleteAll();
  }
}
