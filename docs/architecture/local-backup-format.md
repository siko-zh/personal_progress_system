# PPS local backup, version 1

LF008 implements ADR-010 / spec v3.1 §0.5. This is full replacement, not
cloud sync, merge, or an account identity transfer.

## File contract

- `format: "pps-backup"`, `schema_version: 1` (portable file format).
- `database_schema_version: 7`: explicitly supported SQLite data version.
  Files of versions 4, 5 and 6 are still accepted: they are validated and
  integrity-checked exactly as written, then upgraded in memory. Version 4 files
  get the track of the legacy area on each task and area-only habit (local
  migration 5). Versions 4 to 6 have no goal colour: tracks get palette keys in
  order from the oldest (`created_at`, then `id`), cycling after eight, like
  local migration 7. Other older or newer versions are rejected, never guessed or
  silently truncated. Future changes require a tested backup-format migration
  before acceptance.
- Schema 7 (spec v3.3 §0.7, §5.4.1): `local_goals.color` is a palette key
  (`teal`, `green`, `amber`, `orange`, `rose`, `violet`, `brown`, `slate`),
  never a hex value. `local_goal_streak_norms` stores the weekly streak norm
  history with composite key `(goal_id, effective_week)` (no `id` or
  `workspace_id`): `effective_week` must be a valid ISO Monday (`YYYY-MM-DD`),
  and `weekly_norm` is `null` («Без стрика») or an integer `1..7`. Early
  schema-7 files written before STR001 (without `local_goal_streak_norms`) are
  verified as written and upgraded in memory with an empty list.
- Schema 5 (spec v3.2 §0.6): `local_tasks.goal_id` links a task to its track.
  A task may keep a legacy `area_id` only when that area belongs to the same
  track; the backup is rejected otherwise.
- `exported_at`: UTC instant; `app_version`: producing app version.
- `workspace.record`: technical id, timezone, language, onboarding state and
  timestamps. `workspace.profile`: optional personalization and session defaults.
- `workspace.theme_mode`: only the selected durable appearance preference,
  explicitly allowlisted; never a dump of SecureStore or browser storage.
- `domain_data`: scalar, snake-case records for all ten product tables:
  goals, areas, habits, tasks, availability rules, fixed commitments, work sessions,
  habit entries, habit revisions and track streak norms. IDs, historical title snapshots, archived
  records, timestamps and revisions are retained, without recomputing metrics.
- `integrity.algorithm: "SHA-256"`; checksum of the payload **excluding** integrity,
  encoded as UTF-8 JSON with object keys recursively sorted and array order retained.
  Counts are checked separately against each table. This detects accidental damage;
  it is neither encryption nor authentication of an untrusted sender.

Strict schemas reject unknown root/table/record fields. Before a write we validate
types, enums, dates, timezone, bounds, duration/window order, workspace ownership,
foreign references and uniqueness. Session `goal_id` is intentionally a historical
snapshot, not a live foreign key. Existing availability/schedules are restored as
facts, not replanned against today's constraints.

Exports contain no provider keys, auth credentials, pending AI proposals, derived
query caches, SQLite migration history, or unrelated database tables. A readable
personal-data warning is shown before export. Store files securely yourself.

## Restore / delete safety

1. Pick a file (at most 32 MiB of UTF-8, an in-memory processing safety bound).
2. Parse, validate supported schemas and integrity, and check relationships.
3. Show export date, per-domain counts, timezone/language and full-replacement warning.
4. Require an unchecked-by-default acknowledgement plus a separate confirmation.
5. Revalidate the original file at confirmation; replace child-to-parent / insert
   parent-to-child in **one SQLite transaction**. FK enforcement stays enabled.
   Any read/write failure rolls back the existing workspace and every product row.
6. Drop cached projections and reload the imported workspace/preferences.

Export, restore and delete refuse an active RUNNING session inside the transaction,
including one started after the preview. Finish or abandon it explicitly first;
the app never silently stops it or restores a timer from an old backup timestamp.

Delete uses the same transaction and confirmation, creates a fresh technical id and
empty profile, resets onboarding/appearance, and keeps language/timezone so the
reset remains understandable. Migration history and separately saved backup files
are retained. Import/delete do not touch the legacy backend or any remote data.

Native uses Expo DocumentPicker, FileSystem and Sharing. Only temporary cache copies
are cleaned up after reading/sharing. The browser QA adapter downloads a Blob and
uses a local file picker; no upload to a service. iOS/Android system-picker behavior,
share cancellation and device restart/offline recovery remain release QA in LF010.
