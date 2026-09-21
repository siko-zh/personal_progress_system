create table habits (
    id                     uuid         primary key,
    user_id                uuid         not null references users (id) on delete cascade,
    area_id                uuid         references areas (id) on delete cascade,
    title                  varchar(255) not null,
    description            text,
    measurement_type       varchar(32)  not null default 'TIME',
    frequency_type         varchar(32)  not null default 'DAILY',
    frequency_config       jsonb        not null default '{}',
    normal_target          int,
    minimum_target         int,
    target_unit            varchar(32),
    preferred_time_windows jsonb        not null default '[]',
    avoid_time_windows     jsonb        not null default '[]',
    priority               varchar(32)  not null default 'MEDIUM',
    active                 boolean      not null default true,
    created_at             timestamptz  not null,
    updated_at             timestamptz  not null,
    constraint ck_habits_measurement check (
        measurement_type in ('TIME', 'COUNT', 'BOOLEAN', 'OPTIONAL_RESULT')),
    constraint ck_habits_frequency check (
        frequency_type in ('DAILY', 'WEEKLY', 'TIMES_PER_WEEK', 'TIMES_PER_MONTH')),
    constraint ck_habits_targets check (
        minimum_target is null or normal_target is null or minimum_target <= normal_target)
);

create index ix_habits_user_id on habits (user_id);
create index ix_habits_user_active on habits (user_id, active);
create index ix_habits_user_area on habits (user_id, area_id);
