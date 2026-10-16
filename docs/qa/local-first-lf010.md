# LF010 release QA — in progress

Checkpoint: 2026-10-13. Spec v3.1 §0.5 / ADR-010. This report distinguishes
automated host evidence, owner-confirmed Android smoke and outstanding native
release evidence. An Expo Go session or Hermes export is not an APK/IPA release.

## Completed checks

- Node runtime used locally: 24.19.0. Declared minimum corrected to 22.13.0,
  the [Expo 57 minimum](https://docs.expo.dev/versions/v57.0.0/), not merely
  the first Node version that included SQLite.
- Expo 57.0.28, crypto 57.0.4, router 57.0.26, sharing 57.0.23,
  splash-screen 57.0.10 and jest-expo 57.0.6. `expo install --check` passes.
  No SDK major migration, product architecture or metric formula changes.
- Complete mobile run after patch updates: 59 suites / 302 tests passed.
  Subsequent targeted run: 13/13 tests passed, including two new RU/EN
  confirmation/accessibility checks. Full ESLint (zero warnings) and TypeScript pass.
- Production web export (57 routes) and Android/iOS Hermes JS exports pass.
  A stale Metro/V8 cache warning fell back to a full crawl; both builds completed.
- Added five real file-backed SQLite lifecycle tests: incomplete onboarding
  survives close/reopen; completed plan/history/progress survives reopen;
  active/paused session keeps its id and paused time does not accrue;
  cross-file restore and reset survive reopen; schema/write failures roll back
  and retry after reopen preserves the original workspace. Product calls remain
  offline (unexpected `fetch` fails in the test harness). These are host tests,
  not claims about Android/iOS OS-file-system behavior.
- RU/EN tests cover labelled checkbox checked state, disabled confirmation until
  acknowledgement, enablement after acknowledgement and cancel without deletion.
  Native screen-reader/focus/large-font behavior still needs device verification.
- [LF009 CI run 38265990539](https://github.com/siko-zh/personal_progress_system/actions/runs/38265990539)
  for `5bc5004` succeeds: only mobile job, including lint/types/test/web/native-JS.
  Legacy jobs are not required. Branch metadata reports `protected: false` and
  empty required-check contexts. Detailed protection returns integration 403;
  rulesets returns plan restriction 403. No repository security settings changed.
- Android dev server started on port 4183. Owner confirms Expo Go installed,
  same Wi-Fi, and first launch shows personalization (2026-10-13).
  This confirms app opening only; further device results are not inferred.

## Dependency review

`shell-quote` 1.10.0 → 1.12.0 fixes the
[critical command-injection advisory](https://github.com/advisories/GHSA-pqg4-j6r4-53mv)
within the existing parent's `^1.6.1` range. Latest audit checkpoint:
**0 critical, 50 high, 17 moderate** (67 package/meta-advisories, not 67
independent flaws). The post-install summary varied by one inherited finding;
the explicit final audit is the reported checkpoint.

CI uses `npm audit --audit-level=critical`. This is a new critical-regression
gate, **not** suppression, a clean audit claim or acceptance of other risks;
[npm documents](https://docs.npmjs.com/cli/v11/commands/npm-audit/) that the threshold
changes exit status while retaining the complete report.

| Underlying package | Remaining finding | Required disposition |
| --- | --- | --- |
| braces 3.0.3 | [Deep pattern stack exhaustion](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) | Current published latest remains affected; no fixed release. Metro/Jest tooling dependency, not used to parse product backup text. |
| node-forge 1.4.0 | [RSA signature verification](https://github.com/advisories/GHSA-86w9-cpqp-85rv) | Current published latest remains affected; review Expo CLI/signing exposure and await upstream fix. |
| sprintf-js 1.0.3 | [Unbounded precision DoS](https://github.com/advisories/GHSA-hp3w-g68c-fv3c) | Published latest 1.1.3 is also affected; Jest/coverage tooling chain. |
| decode-uri-component 0.2.2 | [Malformed percent-encoding DoS](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) | Fixed 0.5.0 is ESM and outside parent's `^0.2.2`; use a tested upstream router/backport, not an unverified major override. |
| uuid 7.0.3 | [Buffer bounds for v3/v5/v6](https://github.com/advisories/GHSA-w5hq-g745-h8pq) | xcode dependency requires `^7.0.3`; fixed 11.1.1+ is outside that range. Triage actual tooling exposure and compatible upstream update. |

No `audit fix --force`, SDK downgrade, home-grown crypto/security patch or broad
transitive major override was applied. Remaining findings are **not accepted**
on the owner's behalf; release risk decision/remediation stays open.

## Native checks to finish

Use a new disposable QA plan. If the phone already contains personal data, export
a safe copy first and do not run reset/destructive restore on that workspace.
Record device model, OS version, build/Expo Go version, result and any screenshot.

| Scenario | Android | iOS |
| --- | --- | --- |
| First local launch → optional questions, no login | Owner-confirmed Expo Go smoke | Not run |
| Skip; requested profile/goal; return launch | Pending | Not run |
| Create goal/habit/task; manual work; progress reflects it | Pending | Not run |
| Force-close/reopen; history/preferences retained | Pending | Not run |
| Running/paused timer resume, no duplicate session | Pending | Not run |
| Offline edits/tracking; cold launch in installed native build | Pending | Not run |
| Export via system share/save; reopen the saved JSON | Pending | Not run |
| Import preview/cancel; corrupt-file refusal | Pending | Not run |
| Explicit replacement and reset on disposable QA data | Pending | Not run |
| RU/EN, large text, keyboard, focus and screen reader | Pending | Not run |
| OS/file/share cancellation and recovery without reset | Pending | Not run |

Offline cold launch must be checked in an installed development/release build:
the Expo Go development environment can require Metro to obtain code and is
not proof of the shipped application's cold-start behavior. Windows currently
has no discovered Android SDK/emulator or macOS/iOS simulator; adding cloud/native
build infrastructure or provider credentials needs the owner's explicit choice.

## CI after push

Checked 2026-10-16 with an authenticated `gh` session:

- [Checkpoint run 38293332558](https://github.com/siko-zh/personal_progress_system/actions/runs/38293332558)
  for `5cf61bf` succeeds.
- [Run 38866268539](https://github.com/siko-zh/personal_progress_system/actions/runs/38866268539)
  for the current `main` (`5778c06`, after the UX audit 2026-10 track)
  succeeds: critical-advisory check, lint, typecheck, tests, web export and
  Android/iOS JS export.
- Five runs on 2026-10-15 show `cancelled`: the workflow cancels a run when a
  newer commit is pushed to the same branch. The commits they covered are
  included in the next run, and every run after them is green.

LF010 remains `[~]` until mandatory native and release criteria are satisfied
or the owner explicitly changes scope.
