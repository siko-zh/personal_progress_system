# ADR-010 — Accountless local-first architecture

- Status: accepted
- Date: 2026-10-11
- Decision owner: product owner
- Supersedes: ADR-002 and ADR-006 for the target product runtime

## Context

PPS was initially implemented as a client/server application with registration,
email/password authentication, JWT sessions, Spring Boot and PostgreSQL. The
product owner explicitly removed the account requirement: PPS is a personal
application, should ask useful personalization questions immediately and should
not require email, login or cloud infrastructure.

This is an architecture change, but it must not alter the product's measurement
or interaction invariants: historical progress is durable, Momentum is separate
from streak, missed days do not erase work, analytics stay evidence-based, and
AI never mutates a plan before deterministic validation and user confirmation.

## Decision

PPS will use an accountless, single-workspace, local-first architecture.

```text
Expo UI / feature hooks
        ↓
domain repository ports
        ↓
native SQLite adapter
        ↓
device-local database (source of truth)
```

The local workspace has a stable UUID for relationships, migrations and backup
integrity. It is not an account and has no email, password, token or remote
identity semantics.

### Persistence

- Native iOS/Android persistence uses `expo-sqlite` behind repository ports.
- Schema changes use ordered, transactional local migrations and an application
  schema version.
- Domain code receives typed records and does not issue ad-hoc SQL.
- Dates/times keep the existing UTC-storage and local-time boundary rules.
- Web is a development/visual-QA surface. Because Expo SQLite web support is
  alpha in SDK 57, native architecture must not depend on web parity.
- Tests use deterministic in-memory/fake repositories where practical.

### Onboarding and personalization

The auth gate is replaced by a short onboarding flow. Questions are optional,
skippable and editable later. The first version may ask for:

- display name (optional), language and timezone confirmation;
- one desired outcome or goal;
- activities/routines the user wants to build;
- typical availability and fixed commitments;
- preferred session length, minimum-day preference and feedback tone.

Answers seed a local profile and proposal. The app must distinguish declared
preferences from later behavioral observations and must ask before promoting an
observation into a persistent preference.

### Backup, restore and deletion

The recovery/transfer mechanism is a self-contained, versioned JSON export (for
example `pps-backup-v1.json`) containing:

```text
format
schema_version
exported_at
app_version
workspace
domain_data
integrity metadata
```

The MVP import mode is validated full restore, not silent merge:

1. parse and validate format/schema;
2. show backup date and item counts;
3. explain that current local data will be replaced;
4. require explicit confirmation;
5. restore in one transaction;
6. leave current data untouched if validation or restore fails.

The export must not contain provider keys, access tokens or transient caches.
Settings provides explicit export, import and delete-local-data actions.

### AI boundary

Planning, tracking, metrics, calendar arithmetic, recurrence and conflict
validation run locally. AI remains optional and network-dependent.

The mobile app must not ship an AI provider secret. If direct provider access is
not safe, a replaceable stateless relay may be deployed. It receives only the
minimum context for a user-confirmed request, does not persist prompts/product
data and returns schema-validated proposals. Core app use continues when the
relay is unavailable.

Amendment 2026-10-16 (owner decision, personal app that is not published):
the owner may type their own OpenAI-compatible provider key on the phone. It
is kept in the device keystore only — never in the source, the repository, the
build, the database or a backup — and the app calls the provider directly.
Proposals stay schema-validated and user-confirmed; a build-time relay, when
configured, still takes precedence.

### Legacy backend transition

The current Spring/PostgreSQL/auth system is not deleted in one step. Migration
uses a strangler approach:

1. introduce local database bootstrap, migrations and repository contracts;
2. migrate one bounded feature repository at a time while the current app stays
   usable;
3. move deterministic planning/analytics needed by the app on-device;
4. replace the auth gate with onboarding only after the core tabs no longer
   require authenticated backend calls;
5. add and verify export/import;
6. remove unused auth/API adapters and production-backend release gates;
7. retain only a separate stateless AI relay if it is actually required.

No new product feature may create a fresh dependency on user accounts, JWT,
remote ownership or cloud persistence during this transition.

## Consequences

Positive:

- immediate use without registration or network;
- simpler privacy model and no cloud account lifecycle;
- faster reads/writes and resilient offline operation;
- explicit, user-controlled backup and transfer.

Costs and risks:

- uninstall/device loss can destroy data unless the user exported a backup;
- local migrations and restore need strong transactional tests;
- cross-device sync and server recovery are intentionally unavailable;
- deterministic backend logic must be ported carefully rather than copied into
  UI components;
- optional AI still has a network unavailable/error state.

## Guardrails

- Do not embed SQL or business rules in React components.
- Do not reinterpret `workspace_id` as an account identifier.
- Do not add sync, remote backup or telemetry implicitly.
- Do not import over current data without preview and explicit confirmation.
- Do not send the full local database to an AI service.
- Preserve all core progress, Momentum, recovery, evidence and AI-confirmation
  invariants from the product specification.

## Implementation references

- Expo local-first guide: <https://docs.expo.dev/guides/local-first/>
- Expo SDK 57 SQLite: <https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/>
- Expo FileSystem: <https://docs.expo.dev/versions/latest/sdk/filesystem/>
