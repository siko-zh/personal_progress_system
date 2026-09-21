create table fixed_commitments (
    id          uuid         primary key,
    user_id     uuid         not null references users (id) on delete cascade,
    title       varchar(255) not null,
    commitment_date date,
    day_of_week int,
    start_time  time         not null,
    end_time    time         not null,
    source      varchar(32)  not null default 'MANUAL',
    created_at  timestamptz  not null,
    updated_at  timestamptz  not null,
    constraint ck_fixed_commitments_date_or_day check (
        (commitment_date is null) != (day_of_week is null)),
    constraint ck_fixed_commitments_day check (day_of_week is null or (day_of_week between 1 and 7)),
    constraint ck_fixed_commitments_time check (end_time > start_time),
    constraint ck_fixed_commitments_source check (
        source in ('MANUAL', 'NATURAL_LANGUAGE', 'IMPORTED_CALENDAR', 'DERIVED_FROM_BEHAVIOR'))
);

create index ix_fixed_commitments_user_date on fixed_commitments (user_id, commitment_date);
create index ix_fixed_commitments_user_day on fixed_commitments (user_id, day_of_week);
