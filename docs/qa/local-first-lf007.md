# LF006–LF007 verification

Checkpoint: 2026-10-12. Scope: local planning and accountless onboarding only.

## Automated

- Mobile: 57 suites / 268 tests, full ESLint and TypeScript checks passed.
- Tests use real SQLite for clean/returning workspaces, preference writes, seed
  goal retry deduplication, proposal batch rollback and tracking link preservation.
- Root navigation tests start signed out with no tokens: clean workspace exposes
  onboarding; completed workspace exposes tabs/modals, never auth routes.
- Blank answers remain null, Skip discards partial answers, minimum duration and
  timezone are validated before writes. RU/EN answers retain user-authored text.
- Web production export succeeds with the SQLite worker/WASM asset and configured
  cross-origin isolation headers. Android/iOS Hermes JS exports succeed.

## Browser smoke

Served the production export with `expo serve .expo/lf007-web --port 4177`.
At 390×844, verified:

- Clean SQLite workspace opens optional questions with no account/email/password.
- RU and EN copy, two-step confirmation, one requested goal and explicit preferences.
- Confirm → Today; reload preserves onboarding completion and opens Today.
- Profile displays saved name, Assisted preference and the seeded goal count.
- Editing the profile answers persists; editing the goal updates its existing record.
- Manual Tuesday availability saves without a configured AI relay. Calendar displays
  the local 09:00–17:00 window and the created habit under Needs a time.
- Separate clean localhost origin: Skip opens Today and survives reload.

Screenshot: `apps/mobile/.expo/lf007-onboarding-ru.jpg` (local ignored QA artifact).
The existing Figma navigation shell informed the established tokens and navigation;
the new form reuses Screen, TextField, OptionRow and Button primitives.

## Boundaries and remaining release work

- No provider request or spend made. AI create/edit/reject/stale/conflict scenarios
  are covered by component and deterministic repository tests, not a live provider.
- Expo MCP/native simulators were not available. JS export is not a native binary
  build or device validation; native persistence, keyboard and accessibility QA
  remain explicitly in LF010.
- Expo dev static rendering encountered `Worker chunk not found` for SQLite;
  production export/serve was used for verified web QA. Web SQLite also has a
  single-owner database limitation across concurrent tabs. Native uses exclusive
  SQLite transactions; web is a development/QA surface, not the product architecture.
- Auth source/token/API modules remain transitional legacy for LF009; the active
  gate/profile have no auth restore, remote profile request or sign-out surface.
- GitHub CLI is unavailable on this restored Windows host. Remote CI status is not
  assumed from local success. Unauthenticated Actions API returned 404 for the
  configured repository; an authenticated CI check remains outstanding.
