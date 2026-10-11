# Analytics API

Analytics is descriptive. It reports the user's recorded history and never
turns an association into a causal claim.

## Weekly report

`GET /api/v1/analytics/weekly?weekOffset=0`

The response includes the existing totals, allocation, time-of-day, results,
baseline and recommendations plus a deterministic `rhythm` object:

```json
{
  "rhythm": {
    "activeDays": 4,
    "periodDays": 7,
    "scheduledBlocks": 5,
    "completedBlocks": 3,
    "missedBlocks": 1
  }
}
```

- An active day contains at least one completed work session, completed task,
  or completed/minimum habit entry in the user's timezone. This is the same
  active-day definition used by Momentum.
- Scheduled blocks are non-cancelled, non-archived tasks whose scheduled start
  belongs to the requested week.
- A completed block has task status `COMPLETED`.
- A missed block is explicitly `SKIPPED`, or remains `TODO`/`IN_PROGRESS` after
  its scheduled end. If a legacy task has no end, the backend uses its estimate
  or a 60-minute fallback to determine the end.
- `realResults` contains up to ten distinct result notes from completed work
  sessions. They are user-authored text and clients must display them verbatim.

The seven-day denominator is fixed and is not a new score. It exposes the
approved active-day input behind the Momentum consistency component.

## Evidence thresholds

`GET /api/v1/analytics/patterns` returns only lightweight, deterministic
associations. Pattern detection requires at least ten observations and a
practical effect threshold. The weekly report only embeds strong patterns with
at least twenty observations. Clients must describe these as observed
associations, not causes, and suppress best-day/time claims until the personal
baseline contains at least ten active days.
