# PPS planning calendar API

The calendar is internal to PPS. It does not synchronize with external calendar
providers. All local dates and times are interpreted in the authenticated user's
configured timezone; persisted task timestamps remain absolute UTC instants.

## Read calendar

`GET /api/v1/planning/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD`

Returns 1–31 days with fixed commitments, scheduled flexible actions, usable
free windows, overload flags, and unscheduled tasks/habits. Usable free time is
calculated deterministically as availability minus avoid windows, fixed
commitments, and confirmed scheduled actions.

## Schedule or move an action

`POST /api/v1/planning/schedule`

```json
{
  "habitId": "uuid",
  "date": "2026-09-28",
  "startTime": "13:00",
  "endTime": "14:00",
  "targetVersion": "NORMAL"
}
```

Exactly one of `habitId` and `taskId` is required. The backend rejects slots
outside availability or overlapping fixed/confirmed blocks. Habit scheduling
creates a linked task so WorkSession execution retains both task and habit
context.

`POST /api/v1/planning/tasks/{taskId}/unschedule` removes only the confirmed
time assignment; it does not delete the task or historical progress.

## Plan proposals

`POST /api/v1/planning/proposals` accepts `habitId`, `weekStart`, and optional
`horizonDays` (1–7). A one-day horizon powers Plan/Replan Today; seven days
powers Build My Week. Proposals remain temporary until the existing accept
endpoint is called. Normal targets are preferred, minimum targets are used when
the normal duration cannot fit, and Recovery uses fewer minimum actions.

`POST /api/v1/planning/proposals/{proposalId}/accept` applies only explicitly
selected candidates. Optional `slotOverrides` let the user move a selected slot
before confirmation without changing its proposed duration:

```json
{
  "slotIds": ["slot-uuid"],
  "slotOverrides": [
    {
      "slotId": "slot-uuid",
      "date": "2026-09-29",
      "startTime": "15:00",
      "endTime": "16:00"
    }
  ]
}
```

Acceptance always reruns deterministic availability and conflict validation,
including conflicts introduced after proposal creation and collisions between
selected candidates. A rejected validation leaves the proposal and schedule
unchanged.

## Natural-language planning

`POST /api/v1/ai/plan-proposals` accepts a short request plus an explicit local
date and horizon controlled by the client:

```json
{
  "text": "Найди сегодня время для Java",
  "date": "2026-10-01",
  "horizonDays": 1
}
```

The model can only select IDs from the authenticated user's active habits that
still need time in the requested horizon, and return a short interpretation. It
does not generate dates, times, durations,
recurrence, availability, or metrics. Unknown, inactive, duplicate, malformed,
and empty selections are rejected with `invalid_proposal` rather than falling
back to all habits. Already scheduled or completed habits are not sent in model
context.

For every validated selection the backend invokes the same deterministic
proposal engine documented above. The response contains an `interpretation`,
one or more ordinary `PENDING` planning `proposals`, and their warnings. Merely
creating this response does not create or reschedule tasks; the user must still
preview/edit and explicitly accept selected slots through the standard accept
endpoint. That endpoint revalidates current availability and conflicts at the
time of acceptance.
