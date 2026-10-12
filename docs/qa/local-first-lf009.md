# LF009 verification

Checkpoint: 2026-10-12. Scope: retirement of account/server requirements, not
native release readiness. Spec v3.1 §0.5 / ADR-010 remain source of truth.

## Automated and source review

- Final complete mobile run: **58 suites / 297 tests passed**. Old auth-only suites
  were removed, not product coverage. New tests cover delete-only old-key cleanup
  and enforce accountless source/network/CI boundaries.
- Full ESLint with zero warnings and `tsc --noEmit` passed.
- Production web export: 57 routes, no login/register HTML or auth route group.
  Android and iOS Hermes JS exports passed; no native binary/device claim.
- Source audit finds no imports of removed API/auth/token modules, no auth store
  or remote profile DTO, and no `EXPO_PUBLIC_API_URL` dependency. Direct product
  `fetch` is confined to the optional HTTPS structured-model adapter.
- Old credential keys are deleted without reading/logging/transmitting them.
  OS-store failure does not block local opening; cleanup retries on next launch.
  Native mock and browser-storage tests preserve unrelated preferences.
- Workflow and Compose YAML parse successfully. Automatic CI has only `mobile`
  (lint/types/test/web/native-JS). Historical Maven/image checks exist only in a
  `workflow_dispatch` legacy workflow. Compose services use profile `legacy`.
- Legacy Spring code, Dockerfiles, PostgreSQL volumes, real `.env` files and
  existing Railway deployments are retained; nothing is force-pushed or destroyed.

## Browser smoke

Updated the static server to `.expo/lf009-web` on the **same** origin
`http://127.0.0.1:4177/`. Existing local goal/habit and edited profile/preferences
remain visible after opening the updated build. Today → Profile → Backup works
without email/login/logout or a product backend. EN layout checked at 390×844;
RU backup layout/confirmation/cancel and file download were checked in LF008.

Screenshot: `apps/mobile/.expo/lf009-backup-en.jpg` (ignored local artifact).
No destructive UI restore/reset on user data and no paid AI requests.

## Remaining release evidence (LF010)

- Native clean-install/restart/offline persistence, migrations, iOS/Android system
  picker/share and accessibility/failure recovery must be checked on devices.
- Dependency audit remains at the LF008 checkpoint: 67 findings, including
  critical transitive tooling `shell-quote`; prioritize safe compatible remediation
  before release. No `npm audit fix --force` or SDK-incompatible downgrade applied.
- GitHub CLI/authenticated Actions access is unavailable on this Windows host.
  Local success does **not** establish remote CI success or update GitHub branch
  protection. Verify new mobile checks and remove any obsolete external required
  backend/docker checks with authorized repository access during release QA.
