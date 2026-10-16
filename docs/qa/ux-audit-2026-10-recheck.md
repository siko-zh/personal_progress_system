# UX audit 2026-10 — re-check (QA001)

Date: 2026-10-16. Build: `main` after `de883e7` (all UX-audit tasks and the
QA001 fix). Basis: the user-eyes audit of 2026-10-13 (web, 375×812) and the
owner's decisions of 2026-10-14, tracked in `docs/architecture/backlog.md`
under "UX audit 2026-10".

## How it was checked

- **Scenarios** — the web export (`expo export --platform web`) served with
  COOP/COEP on `127.0.0.1:8091`, driven in headless Chrome over the DevTools
  protocol from a fresh profile per run (no prior data):
  - RU, dark, 375×812 — full path;
  - EN, light, 412×915 — first-run path, Progress, Statistics, Calendar.
- **Layout audit** — a script on every screen of both runs: horizontal page
  scroll, elements beyond the screen edge, clipped text, overlapping text,
  text contrast below 4.5:1 (3:1 for large text and glyphs), content left
  under the tab bar after scrolling to the end. Earlier in the same audit
  track (UIX007) the same script ran on 15 screens at 320/375/412 px in the
  light theme and 320 px in the dark theme.
- **Automated gates** — `eslint`, `tsc --noEmit`, `jest` (66 suites, 372
  tests), web export.

Not covered here: native Android/iOS (Expo Go), real keyboards, screen
readers, haptics, the system share sheet and file picker. These stay with the
owner (see "Left for the owner").

## Scenario results

| Scenario | RU · dark · 375 | EN · light · 412 |
| --- | --- | --- |
| First launch opens onboarding with "Step 1 of 2" | PASS | PASS |
| The onboarding direction becomes the first track; Today asks for its first habit instead of a new track | PASS | PASS |
| Habit form saves and returns to Today | PASS | PASS |
| Work logged afterwards shows as "31 / 60 min" on Today | PASS | PASS |
| Focus session → result → back to Today | PASS | — |
| Skip screen offers "Do the minimum" first | PASS | — |
| Deleting local data is marked dangerous and offers "Save a copy first" | PASS | — |
| Heatmap opens on the newest week | PASS | PASS |
| Momentum card opens "What Momentum is made of" | PASS | PASS |
| Statistics shows the week by track | PASS | PASS |
| Browser tab is named after the screen ("Calendar · Personal Progress") | PASS | PASS |
| Layout audit, 13 screens | no issues | no issues |

## Found and fixed during QA001

- **Web: "Could not open local data" after opening another address of the
  app** (severity 1 on web, fixed in `de883e7`). Chrome froze the previous
  page in the back/forward cache with its expo-sqlite worker alive, and
  `AccessHandlePoolVFS` keeps the OPFS files for the worker's whole life, so
  the next page could never open the database, even after "Try again". The
  page now holds a Web Lock, which makes Chrome evict the frozen page, and
  opening is retried for a moment. A second live tab gets "Personal Progress
  is already open in another tab". Verified with the back/forward cache on
  and with two tabs.

## Status of the audit improvements

| Audit finding | Task | Status |
| --- | --- | --- |
| Decisions not written down (Track, Momentum v1.1, AI without relay, habit frequency) | DOC001 | Done — `a662a66` |
| Duplicate goal after onboarding; empty Today ignored the new track | UXA001 | Done — `62dfbd0` |
| A goal could not be removed | UXA002 | Done — archive with confirmation, `62dfbd0` |
| A session was lost with one tap | UXA003 | Done — confirmation "Delete N min of work?", `62dfbd0` |
| Dead end after a session | UXA004 | Done — back to Today, `62dfbd0` |
| Onboarding answers had no effect | UXA005 | Done — session lengths become defaults, `62dfbd0` |
| AI buttons always failed without a relay | UXA006 | Done — hidden without a relay, `62dfbd0` |
| Planning offered "0 of 0" without free time | UXA007 | Done — asks for free time first, `51d73c7` |
| A skip overrode work already done | UXA008 | Done — recorded work decides; undo skip; "do the minimum", `773b6f9` |
| Habit frequency and type only through AI | UXA009 | Done — "Advanced" block, `268a90b` |
| Work could not be logged for another day or corrected | UXA010 | Done — day choice, time correction at finish, `afc7012` |
| Goal and area were two confusing levels | TRK001–TRK003 | Done — one "Track" level, tasks linked to tracks (schema v5), `62dfbd0` |
| "1 сессий", ISO dates, mixed languages | UIX001 | Done — plural forms, readable dates, `7e7a234` |
| Heatmap opened on old weeks without labels; low pace looked empty | UIX002 | Done — newest week, labels, legend, blue scale, `e6d1bba` |
| Seven competing buttons on Today | UIX003 | Done — one primary action, the rest as rows, `3722c5f` |
| Forms differed; errors could stay off-screen | UIX004 | Done — one form shell with Cancel, focus on the first error, `2dbb72f` |
| Onboarding: no progress, radio lists, typed timezone | UIX005 | Done — step indicator, chips, timezone search, `d569f23` |
| 11 px captions, quiet "delete data", dash for a skip, no page title | UIX006 | Done — `63c187a` |
| Light theme and narrow screens: contrast, clipping | UIX007 | Done — `fe59820`, `8a38aaa` |
| A day on one track lowered Momentum | M110 | Done — Momentum v1.1, `4b5f13d` |
| Momentum was not explained | M111 | Done — breakdown on tap, `9124585` |
| "Missed 0" contradicted "Tired 1×"; no view of the week by track | STAT001 | Done — tracks of the week, labelled blocks, `1c0921f` |
| Re-check | QA001 | Web done; Expo Go on Android is left for the owner |

## Left for the owner

- Expo Go on Android: the scenarios above on a device. Before updating an
  existing installation, export a backup: TRK002 migrates the database from
  schema v4 to v5.
- The LF010 device checks (date pickers, the share sheet, offline restart)
  and the dependency advisories review.

## Screenshots

RU · dark · 375×812: `qa001-web-ru-dark-375x812-onboarding.png`,
`-today-first-habit.png`, `-habit-form.png`, `-today.png`, `-session.png`,
`-complete.png`, `-saved.png`, `-skip.png`, `-profile.png`,
`-delete-warning.png`, `-progress.png`, `-statistics.png`, `-calendar.png`.

EN · light · 412×915: `qa001-web-en-light-412x915-onboarding.png`,
`-today-first-habit.png`, `-habit-form.png`, `-today.png`, `-progress.png`,
`-statistics.png`, `-calendar.png`.

They replace the APS009 auth-shell screenshots as current web evidence; the
old login screen no longer exists (LF007).
