create table users (
    id            uuid         primary key,
    email         varchar(320) not null,
    password_hash varchar(255) not null,
    timezone      varchar(64)  not null,
    locale        varchar(16)  not null,
    created_at    timestamptz  not null,
    updated_at    timestamptz  not null
);

create unique index ux_users_email_lower on users (lower(email));
