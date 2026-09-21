create table habit_entries (
    id          uuid         primary key,
    habit_id    uuid         not null references habits (id) on delete cascade,
    user_id     uuid         not null references users (id) on delete cascade,
    local_date  date         not null,
    status      varchar(32)  not null,
    value       int,
    note        text,
    skip_reason varchar(32),
    created_at  timestamptz  not null,
    constraint uq_habit_entries_habit_date unique (habit_id, local_date),
    constraint ck_habit_entries_status check (status in ('DONE', 'MINIMUM', 'SKIPPED')),
    constraint ck_habit_entries_skip_reason check (
        skip_reason is null or skip_reason in (
            'NO_TIME',
            'TIRED',
            'TOO_HARD',
            'DID_NOT_KNOW_WHAT_TO_DO',
            'FORGOT',
            'LOW_MOTIVATION',
            'OTHER'
        )
    )
);

create index ix_habit_entries_user_date on habit_entries (user_id, local_date);
create index ix_habit_entries_habit_date on habit_entries (habit_id, local_date);
