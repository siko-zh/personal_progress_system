# Progress API

Progress is an evidence hierarchy, not a synthetic completion score. Clients
assemble the hierarchy from goals, their habits/tasks, historical allocation
and completed work sessions.

## Historical evidence

`GET /api/v1/progress/history?range=THREE_MONTHS`

The response contains the period totals and `byArea` allocation records. Each
record carries both `areaId`/`areaTitle` and `goalId`/`goalTitle` when those
links exist. A habit attached directly to a goal has a null area but remains a
separate goal allocation; direct-goal work from different goals must never be
merged into one anonymous bucket.

Supported ranges are `THREE_MONTHS`, `SIX_MONTHS`, `TWELVE_MONTHS` and `ALL`.
The accumulated minutes, sessions and completed tasks are recorded evidence,
not a percentage of an open-ended goal.

## Goal-linked sessions and results

`GET /api/v1/work-sessions?limit=100`

Each list item includes `goalId` and `goalTitle` resolved in this order:

1. a linked task's area and its goal;
2. a linked habit's direct goal;
3. a linked habit's area and its goal.

For completed sessions, `resultNote` is the user's own result text. The Progress
and goal-detail views may present these notes as recent milestones, but must not
invent threshold achievements, badges or inferred outcomes. Missing or failed
session history is shown explicitly rather than being represented as an empty
history.

## Momentum boundary

`GET /api/v1/progress/momentum` and
`GET /api/v1/progress/heatmap?metric=MOMENTUM` expose the adaptive Momentum
trend defined by `docs/analytics/momentum-spec.md`. Momentum remains separate
from the historical evidence hierarchy and does not replace streaks or become
a goal-completion score.
