import { LOCAL_SCHEMA_VERSION } from '../migrations';
import type { LocalBackupRepository } from './repository';
import { BACKUP_SCHEMA, BACKUP_SCHEMA_V4, BACKUP_SCHEMA_V6, LEGACY_V4_DATABASE_SCHEMA_VERSION, MAX_BACKUP_BYTES, BackupError, backupCounts,
  canonicalJson, upgradeV4Document, upgradeV6Document, validateBackupRelations,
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
    // Files from database schemas 4 to 6 are verified as written, then upgraded in memory.
    const version = (input as { database_schema_version?: unknown } | null)?.database_schema_version;
    const legacy = version === LEGACY_V4_DATABASE_SCHEMA_VERSION ? 4 : version === 5 || version === 6 ? 6 : 0;
    const parsed = legacy === 4 ? BACKUP_SCHEMA_V4.safeParse(input) : legacy === 6 ? BACKUP_SCHEMA_V6.safeParse(input) : BACKUP_SCHEMA.safeParse(input);
    if (!parsed.success) throw new BackupError('invalid_backup', 'The backup format or schema is not supported. No data was changed.');
    const verified = parsed.data as BackupDocument;
    const { integrity, ...payload } = verified;
    if (await this.digest(canonicalJson(payload)) !== integrity.checksum || canonicalJson(backupCounts(verified)) !== canonicalJson(integrity.counts)) {
      throw new BackupError('backup_integrity', 'The backup integrity check failed. No data was changed.');
    }
    const document = legacy === 4 ? upgradeV4Document(parsed.data as Parameters<typeof upgradeV4Document>[0])
      : legacy === 6 ? upgradeV6Document(parsed.data as Parameters<typeof upgradeV6Document>[0]) : verified;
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
