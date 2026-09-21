create table availability_rules (
    id          uuid         primary key,
    user_id     uuid         not null references users (id) on delete cascade,
    day_of_week int          not null,
    start_time  time         not null,
    end_time    time         not null,
    kind        varchar(32)  not null,
    source      varchar(32)  not null default 'MANUAL',
    active      boolean      not null default true,
    created_at  timestamptz  not null,
    updated_at  timestamptz  not null,
    constraint ck_availability_rules_day check (day_of_week between 1 and 7),
    constraint ck_availability_rules_time check (end_time > start_time),
    constraint ck_availability_rules_kind check (kind in ('AVAILABLE', 'PREFERRED', 'AVOID')),
    constraint ck_availability_rules_source check (
        source in ('MANUAL', 'NATURAL_LANGUAGE', 'IMPORTED_CALENDAR', 'DERIVED_FROM_BEHAVIOR'))
);

create index ix_availability_rules_user_day on availability_rules (user_id, day_of_week);
create index ix_availability_rules_user_active on availability_rules (user_id, active);
