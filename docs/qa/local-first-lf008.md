# LF008 verification

Checkpoint: 2026-10-12. Contract: `docs/architecture/local-backup-format.md`.

## Automated

- Complete mobile run: 59 suites / 298 tests passed. Added native file-adapter
  suite: 6 tests passed. Full ESLint (zero warnings) and TypeScript passed.
- Real SQLite export/restore covers all nine product tables, a different target
  workspace, stable IDs, RU personalization/timezone, theme, schedules, history
  and habit revisions. Preview/cancel/false confirmation make no writes.
- Invalid versions, unknown fields, corrupt JSON/checksum/counts, foreign
  workspace, broken references, duplicate daily entries, invalid dates/windows,
  durations/profile and history shapes reject before replacement.
- A failing SQLite trigger midway through insertion rolls back all deletion and
  replacement. A reset/profile creation failure also rolls back the whole reset.
- Session started after preview blocks replacement/deletion inside the transaction.
- Native adapter mocks verify system picking/sharing, unavailable sharing, failure,
  cancel, size checks and temporary cache cleanup without deleting original files.
- Web production export and Android/iOS Hermes JS exports passed. These are **not**
  native device runs or native binary builds.

## Browser smoke

Separate QA origin `127.0.0.1:4178`, no writes to the user's existing 4177 database.
At 390×844: RU Profile → Backup and local data; copy/buttons fit; delete preview
starts unchecked with a disabled confirmation; Cancel returns safely. Export
downloads a JSON file with `pps-backup`, format version 1, SQLite version 4 and
SHA-256 metadata. Reload retains the local workspace. No cloud/provider request.

Screenshot: `apps/mobile/.expo/lf008-backup-ru.jpg` (ignored local artifact).
Destructive restore/delete exercised only with ephemeral test SQLite, not via
the browser UI on user data. Native file-picker/share-sheet and offline/restart
behavior require LF010 device verification. Reused existing themed form primitives.

## Release boundaries

- Existing React `act` warnings remain in some unrelated screen tests; assertions pass.
- `npm audit` on this dependency tree reports 67 advisories (17 moderate, 49 high,
  1 critical). The critical item is transitive tooling `shell-quote` GHSA-pqg4-j6r4-53mv.
  Expo Sharing inherits a moderate advisory via the already-present Expo config
  tooling; the suggested major downgrade is incompatible with SDK 57. No forced
  dependency downgrade/upgrade was applied. Dependency remediation and a fresh
  audit are release work, not a claim that the native release is ready.
- Auth/runtime source retirement is LF009. Remote GitHub Actions status cannot
  be verified on this host without an authenticated GitHub client.
