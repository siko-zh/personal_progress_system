create table ai_suggestions (
    id          uuid         primary key,
    user_id     uuid         not null references users (id) on delete cascade,
    kind        varchar(64)  not null,
    title       varchar(255) not null,
    description text         not null,
    basis       varchar(512) not null,
    payload     jsonb        not null,
    status      varchar(32)  not null default 'NEW',
    created_at  timestamptz  not null,
    constraint ck_ai_suggestions_kind check (kind in ('PREFERRED_WINDOW')),
    constraint ck_ai_suggestions_status check (status in ('NEW', 'ACCEPTED', 'REJECTED'))
);

create index ix_ai_suggestions_user_status on ai_suggestions (user_id, status);
