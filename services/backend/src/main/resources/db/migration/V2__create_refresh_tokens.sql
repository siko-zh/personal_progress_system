create table refresh_tokens (
    id         uuid         primary key,
    user_id    uuid         not null references users (id) on delete cascade,
    token_hash varchar(64)  not null,
    expires_at timestamptz  not null,
    revoked_at timestamptz,
    created_at timestamptz  not null
);

create unique index ux_refresh_tokens_token_hash on refresh_tokens (token_hash);
create index ix_refresh_tokens_user_id on refresh_tokens (user_id);
