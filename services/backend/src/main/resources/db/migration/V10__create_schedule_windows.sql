create table schedule_windows (
    id          uuid         primary key,
    user_id     uuid         not null references users (id) on delete cascade,
    day_of_week int          not null,
    start_time  time         not null,
    end_time    time         not null,
    window_type varchar(32)  not null,
    priority    varchar(32)  not null default 'MEDIUM',
    created_at  timestamptz  not null,
    updated_at  timestamptz  not null,
    constraint ck_schedule_windows_day check (day_of_week between 1 and 7),
    constraint ck_schedule_windows_time check (end_time > start_time),
    constraint ck_schedule_windows_type check (
        window_type in ('DEEP_WORK', 'LIGHT_WORK', 'TRAINING', 'FLEXIBLE', 'REST')),
    constraint ck_schedule_windows_priority check (priority in ('LOW', 'MEDIUM', 'HIGH'))
);

create index ix_schedule_windows_user_day on schedule_windows (user_id, day_of_week);
