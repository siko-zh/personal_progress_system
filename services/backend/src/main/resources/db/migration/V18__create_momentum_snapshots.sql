create table momentum_snapshots (
    id                      uuid         primary key,
    user_id                 uuid         not null references users (id) on delete cascade,
    local_date              date         not null,
    score                   int          not null,
    work_minutes            int          not null,
    completed_tasks         int          not null,
    completed_habits        int          not null,
    goal_coverage           int          not null,
    active_goals            int          not null,
    minimum_day_maintained  boolean      not null,
    trend_7d                double precision not null,
    trend_14d               double precision not null,
    trend_30d               double precision not null,
    momentum_algorithm_version varchar(32) not null,
    created_at              timestamptz  not null,
    constraint uq_momentum_snapshots_user_date unique (user_id, local_date),
    constraint ck_momentum_snapshots_score check (score between 0 and 100)
);

create index ix_momentum_snapshots_user_date on momentum_snapshots (user_id, local_date);
