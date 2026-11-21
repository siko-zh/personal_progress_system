# PPS release verification

Last updated: 2026-10-11

This document is the evidence log for APS009. A check is `PASS` only when it
was run against the current working tree. Web checks do not substitute for
native iOS or Android checks.

## Automated gates

| Gate | Command / evidence | Status |
| --- | --- | --- |
| Mobile lint | `eslint . --max-warnings 0` | PASS — 2026-10-11 |
| Mobile types | `tsc --noEmit` | PASS — 2026-10-11 |
| Mobile tests | `jest --runInBand --no-cache` | PASS — 39 suites / 159 tests, 2026-10-11 |
| Expo Doctor | `expo-doctor` | PASS — 21/21 checks, 2026-10-11 |
| Expo Web export | `expo export --platform web --output-dir dist --clear` | PASS — 56 static routes, 2026-10-11 |
| Web auth smoke | Headless Chrome, 375×667 / 390×844 / 412×915, EN/RU, light/dark, reduced motion | PASS — no horizontal overflow, 2026-10-11 |
| RU catalogue coverage | 363 `t(...)` literals, 0 missing RU entries | PASS — static audit, 2026-10-11 |
| Backend package | `./mvnw -DskipTests package` on Temurin 25.0.4 | PASS — executable Spring Boot JAR built, 2026-10-11 |
| Backend | `./mvnw verify` on Temurin 25.0.4 with Docker Desktop 29.8.2 | PASS — 342 tests, 0 failures/errors/skips; PostgreSQL 18 Testcontainer and all 22 Flyway migrations verified, 2026-10-11 |
| Backend container | `docker build -f services/backend/Dockerfile -t pps-backend:aps009 services/backend` | PASS — multi-stage Java 25 image built locally, 2026-10-11 |
| CI | GitHub Actions for the release commit | PENDING — current changes are not committed or pushed |

APS009 was superseded on 2026-10-11 by the accountless local-first migration
(ADR-010). The results above remain useful regression evidence, but the old
auth/account-based release gate is no longer a product release target. Native
release verification resumes under LF010 after local persistence and onboarding
replace the legacy backend/auth path.

## Device and environment matrix

Run every scenario below at least once on each native platform. Repeat the
localisation, keyboard and motion rows in both languages.

| Profile | Minimum coverage | Status |
| --- | --- | --- |
| iOS compact | 375×667, light, EN | PENDING |
| iOS notched | 393×852, dark, RU | PENDING |
| Android compact | 360×800, light, RU, 3-button navigation | PENDING |
| Android tall | 412×915, dark, EN, gesture navigation | PENDING |
| Web reference | 375×667 / 390×844 / 412×915, light/dark, EN/RU | PARTIAL — auth shell and export pass; authenticated A–T sweep pending |

For each native profile verify safe-area edges, rotation lock, keyboard
reachability, keyboard tab-bar hiding, system back, long copy, and large text.

## Visual scenarios

Store screenshots or recordings with the scenario letter, platform, viewport,
theme and locale in the filename. `A–L` are also the CAL004 planning/recovery
visual set.

| ID | Scenario | Required evidence | Status |
| --- | --- | --- | --- |
| A | Today populated | time-ordered plan with the Now card, missed banner, habits, needs-time and recovery hierarchy | PENDING |
| B | Today empty/loading/error | skeleton, fresh-account actions, failed request and retry | PENDING |
| C | Quick Add | task, habit, manual log and modal dismissal | PENDING |
| D | Focus | simple timer and Pomodoro setup, running and background/foreground | PENDING |
| E | Completion | keyboard reachability, result note, task completion and success state | PENDING |
| F | Calendar day | current-time marker, fixed/free/action blocks and short-block hit target | PENDING |
| G | Calendar week | day selection, overload copy, safe areas and long titles | PENDING |
| H | Manual planning | schedule, move, unschedule and fixed commitment forms with keyboard | PENDING |
| I | AI planning review | plan day/week, edit proposal, select/deselect and explicit apply | PENDING |
| J | Proposal edges | reject, conflict, expired proposal, partial fit and retry | PENDING |
| K | Recovery planning | replan today, minimum fallback and missed-action shortcuts | PENDING |
| L | Planning localisation | A–K key paths in EN and RU with user-authored text unchanged | PENDING |
| M | Goals | hierarchy expansion, task toggle, skip reason and recovery copy | PENDING |
| N | Progress | totals, goal rails, heatmap selection, milestones and empty growth state | PENDING |
| O | Statistics/history | populated, suppressed/empty samples and focus metadata | PENDING |
| P | Auth/profile | login, registration, language persistence, theme and logout | PENDING |
| Q | Accessibility | screen-reader order, labels/states, 48dp targets and large text | PENDING |
| R | Keyboard/safe areas | every form, notches, Android navigation and tab-bar hiding | PENDING |
| S | Motion | OS Reduce Motion on/off; progress rails and press feedback | PENDING |
| T | Release feel | haptics, scrolling and animation smoothness on a lower-end Android device | PENDING |

## Automated accessibility contracts

The current test suite covers these structural contracts:

- shared keyboard avoidance and scrollable form reachability;
- custom tab-bar hiding while the keyboard is visible;
- left, right and bottom safe-area insets;
- 48dp buttons, segmented controls, goal task rows, skip links and Settings;
- expanded hit targets for heatmap cells and short Calendar action blocks;
- accessible selection/check states and live error regions;
- system reduced-motion handling for Reanimated progress rails and suppression
  of decorative press scaling.

These contracts reduce regression risk but do not replace screen-reader,
keyboard or real-device observation.

## Current-tree web evidence

> Historical (APS009, 2026-10-11). The auth shell shown below was removed with
> the accountless onboarding (LF007). Current web evidence is the QA001
> re-check: `docs/qa/ux-audit-2026-10-recheck.md` and its `qa001-*.png`
> screenshots.

The unauthenticated shell was rendered from the current Expo Web export in
headless Chrome. Each run used a fresh browser context with an explicit locale,
colour scheme, viewport and motion preference. All four runs had matching
viewport and document widths, two visible form inputs and three accessible
buttons.

- `aps009-web-en-light-375x667.png`
- `aps009-web-en-light-390x844.png`
- `aps009-web-ru-dark-390x844.png`
- `aps009-web-ru-dark-412x915.png`

The Codex in-app browser cannot reach the host loopback server in this
environment (`ERR_CONNECTION_TIMED_OUT`), so the same export was checked with a
host-local headless Chrome process. This evidence covers only the auth shell;
it does not replace authenticated or native scenarios.

## Release sign-off

APS009 remains in progress until all of the following are true:

- automated mobile and backend gates pass on the release commit;
- scenarios A–T have evidence with no unresolved severity-1/2 issue;
- native Reduced Motion and haptics are checked in a release build;
- the release commit is pushed and its CI workflow is green.
