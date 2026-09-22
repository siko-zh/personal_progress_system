create table change_proposals (
    id                uuid         primary key,
    user_id           uuid         not null references users (id) on delete cascade,
    target_entity     varchar(32)  not null,
    entity_id         uuid         not null,
    requested_changes jsonb        not null,
    validation_result jsonb        not null,
    before_snapshot   jsonb        not null,
    after_snapshot    jsonb        not null,
    status            varchar(32)  not null default 'PENDING',
    created_at        timestamptz  not null,
    constraint ck_change_proposals_target check (target_entity in ('HABIT')),
    constraint ck_change_proposals_status check (status in ('PENDING', 'CONFIRMED', 'REJECTED'))
);

create index ix_change_proposals_user on change_proposals (user_id);
create index ix_change_proposals_user_status on change_proposals (user_id, status);
