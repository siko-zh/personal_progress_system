create table goals (
    id          uuid         primary key,
    user_id     uuid         not null references users (id) on delete cascade,
    title       varchar(255) not null,
    description text,
    status      varchar(32)  not null default 'ACTIVE',
    priority    varchar(32)  not null default 'MEDIUM',
    start_date  date,
    target_date date,
    created_at  timestamptz  not null,
    updated_at  timestamptz  not null,
    constraint ck_goals_status check (status in ('ACTIVE', 'COMPLETED', 'ARCHIVED')),
    constraint ck_goals_priority check (priority in ('LOW', 'MEDIUM', 'HIGH')),
    constraint ck_goals_dates check (target_date is null or start_date is null or target_date >= start_date)
);

create index ix_goals_user_id on goals (user_id);
create index ix_goals_user_status on goals (user_id, status);
