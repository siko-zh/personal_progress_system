import { LOCAL_SCHEMA_VERSION } from '../migrations';
import type { LocalBackupRepository } from './repository';
import { BACKUP_SCHEMA, BACKUP_SCHEMA_V4, BACKUP_SCHEMA_V6, BACKUP_SCHEMA_V7_WITHOUT_NORMS, LEGACY_V4_DATABASE_SCHEMA_VERSION, MAX_BACKUP_BYTES, WORKSPACE_OWNED_BACKUP_TABLES, BackupError, backupCounts,
  canonicalJson, upgradeV4Document, upgradeV6Document, upgradeV7WithoutNorms, validateBackupRelations,
  type BackupCounts, type BackupDocument, type BackupPayload, type BackupSnapshot } from './schema';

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
    const document: BackupDocument = { ...payload, integrity: { algorithm: 'SHA-256', checksum: await this.digest(canonicalJson(payload)), counts: backupCounts(snapshot) as BackupCounts } };
    BACKUP_SCHEMA.parse(document);
    const text = JSON.stringify(document, null, 2);
    assertSafeSize(text);
    return text;
  }

  async preview(text: string): Promise<BackupPreview> {
    assertSafeSize(text);
    let input: unknown;
    try { input = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new BackupError('invalid_backup', 'Choose a valid PPS JSON backup.'); }
    // Files from database schemas 4 to 6 and pre-STR001 schema 7 are verified as written, then upgraded in memory.
    const raw = input as { database_schema_version?: unknown; domain_data?: Record<string, unknown> | null; integrity?: { counts?: Record<string, unknown> | null } | null } | null;
    const version = raw?.database_schema_version;
    const hasNormsField =
      (raw?.domain_data != null && typeof raw.domain_data === 'object' && 'local_goal_streak_norms' in raw.domain_data) ||
      (raw?.integrity?.counts != null && typeof raw.integrity.counts === 'object' && 'local_goal_streak_norms' in raw.integrity.counts);
    const mode = version === LEGACY_V4_DATABASE_SCHEMA_VERSION ? 'v4'
      : version === 5 || version === 6 ? 'v6'
      : version === LOCAL_SCHEMA_VERSION && !hasNormsField ? 'v7-no-norms'
      : 'current';
    const parsed = mode === 'v4' ? BACKUP_SCHEMA_V4.safeParse(input)
      : mode === 'v6' ? BACKUP_SCHEMA_V6.safeParse(input)
      : mode === 'v7-no-norms' ? BACKUP_SCHEMA_V7_WITHOUT_NORMS.safeParse(input)
      : BACKUP_SCHEMA.safeParse(input);
    if (!parsed.success) throw new BackupError('invalid_backup', 'The backup format or schema is not supported. No data was changed.');
    const verified = parsed.data as unknown as BackupDocument;
    const { integrity, ...payload } = verified;
    const expectedCounts = mode === 'current'
      ? backupCounts(verified)
      : backupCounts(verified, WORKSPACE_OWNED_BACKUP_TABLES);
    if (await this.digest(canonicalJson(payload)) !== integrity.checksum || canonicalJson(expectedCounts) !== canonicalJson(integrity.counts)) {
      throw new BackupError('backup_integrity', 'The backup integrity check failed. No data was changed.');
    }
    const document = mode === 'v4' ? upgradeV4Document(parsed.data as Parameters<typeof upgradeV4Document>[0])
      : mode === 'v6' ? upgradeV6Document(parsed.data as Parameters<typeof upgradeV6Document>[0])
      : mode === 'v7-no-norms' ? upgradeV7WithoutNorms(parsed.data as Parameters<typeof upgradeV7WithoutNorms>[0])
      : verified;
    validateBackupRelations(document);
    return { document, counts: document.integrity.counts, totalRecords: Object.values(document.integrity.counts).reduce((sum, count) => sum + count, 0) };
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
