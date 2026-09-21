create table tasks (
    id                uuid         primary key,
    user_id           uuid         not null references users (id) on delete cascade,
    area_id           uuid         references areas (id) on delete cascade,
    title             varchar(255) not null,
    description       text,
    task_type         varchar(32)  not null default 'DEEP_WORK',
    estimated_minutes int,
    minimum_minutes   int,
    scheduled_start   timestamptz,
    scheduled_end     timestamptz,
    status            varchar(32)  not null default 'TODO',
    priority          varchar(32)  not null default 'MEDIUM',
    created_at        timestamptz  not null,
    updated_at        timestamptz  not null,
    completed_at      timestamptz,
    constraint ck_tasks_type check (task_type in ('DEEP_WORK', 'LIGHT_WORK', 'ROUTINE')),
    constraint ck_tasks_status check (status in ('TODO', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED', 'ARCHIVED')),
    constraint ck_tasks_priority check (priority in ('LOW', 'MEDIUM', 'HIGH')),
    constraint ck_tasks_estimated_minutes check (estimated_minutes is null or estimated_minutes > 0),
    constraint ck_tasks_minimum_minutes check (minimum_minutes is null or (minimum_minutes > 0 and (estimated_minutes is null or minimum_minutes <= estimated_minutes))),
    constraint ck_tasks_scheduled check (scheduled_end is null or scheduled_start is null or scheduled_end >= scheduled_start)
);

create index ix_tasks_user_id on tasks (user_id);
create index ix_tasks_user_status on tasks (user_id, status);
create index ix_tasks_user_area on tasks (user_id, area_id);
create index ix_tasks_user_scheduled on tasks (user_id, scheduled_start);
