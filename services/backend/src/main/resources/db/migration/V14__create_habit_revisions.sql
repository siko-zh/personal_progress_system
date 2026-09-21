create table habit_revisions (
    id              uuid         primary key,
    habit_id        uuid         not null references habits (id) on delete cascade,
    version         int          not null,
    changed_fields  text[]       not null default '{}',
    previous_values jsonb        not null,
    new_values      jsonb        not null,
    source          varchar(32)  not null,
    created_at      timestamptz  not null,
    constraint uq_habit_revisions_habit_version unique (habit_id, version),
    constraint ck_habit_revisions_source check (
        source in ('USER_UI', 'USER_NATURAL_LANGUAGE', 'AI_PROPOSAL_CONFIRMED', 'SYSTEM_MIGRATION'))
);

create index ix_habit_revisions_habit on habit_revisions (habit_id);
