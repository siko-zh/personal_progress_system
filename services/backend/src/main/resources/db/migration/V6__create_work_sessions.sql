create table work_sessions (
    id                uuid         primary key,
    user_id           uuid         not null references users (id) on delete cascade,
    task_id           uuid         references tasks (id) on delete cascade,
    started_at        timestamptz  not null,
    ended_at          timestamptz,
    duration_minutes  int,
    tracking_method   varchar(32)  not null default 'TIMER',
    result_note       text,
    completion_status varchar(32)  not null default 'RUNNING',
    created_at        timestamptz  not null,
    constraint ck_work_sessions_method check (tracking_method in ('TIMER', 'MANUAL', 'IMPORTED')),
    constraint ck_work_sessions_status check (completion_status in ('RUNNING', 'COMPLETED', 'ABANDONED')),
    constraint ck_work_sessions_duration check (duration_minutes is null or duration_minutes > 0),
    constraint ck_work_sessions_ended check (ended_at is null or ended_at >= started_at)
);

create index ix_work_sessions_user_started on work_sessions (user_id, started_at);
create index ix_work_sessions_user_task on work_sessions (user_id, task_id);
