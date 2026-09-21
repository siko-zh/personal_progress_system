create table areas (
    id          uuid         primary key,
    goal_id     uuid         not null references goals (id) on delete cascade,
    title       varchar(255) not null,
    description text,
    weight      int          not null default 1,
    status      varchar(32)  not null default 'ACTIVE',
    created_at  timestamptz  not null,
    updated_at  timestamptz  not null,
    constraint ck_areas_weight check (weight > 0),
    constraint ck_areas_status check (status in ('ACTIVE', 'COMPLETED', 'ARCHIVED'))
);

create index ix_areas_goal_id on areas (goal_id);
create index ix_areas_goal_status on areas (goal_id, status);
