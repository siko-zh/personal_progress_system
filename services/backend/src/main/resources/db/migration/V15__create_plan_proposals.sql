create table plan_proposals (
    id              uuid         primary key,
    user_id         uuid         not null references users (id) on delete cascade,
    habit_id        uuid         not null references habits (id) on delete cascade,
    source_input    text,
    habit_snapshot  jsonb        not null,
    candidate_slots jsonb        not null,
    explanation     text         not null default '',
    warnings        jsonb        not null default '[]',
    expires_at      timestamptz  not null,
    status          varchar(32)  not null default 'PENDING',
    created_at      timestamptz  not null,
    constraint ck_plan_proposals_status check (
        status in ('PENDING', 'ACCEPTED', 'EDITED', 'REJECTED', 'EXPIRED'))
);

create index ix_plan_proposals_user on plan_proposals (user_id);
create index ix_plan_proposals_user_status on plan_proposals (user_id, status);
