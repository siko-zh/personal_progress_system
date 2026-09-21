create table user_profiles (
    id                       uuid         primary key,
    user_id                  uuid         not null unique references users (id) on delete cascade,
    display_name             varchar(255),
    planning_mode            varchar(64),
    preferred_feedback_style varchar(64),
    default_session_lengths  jsonb,
    default_minimum_effort   jsonb,
    created_at               timestamptz  not null,
    updated_at               timestamptz  not null
);

create index ix_user_profiles_user_id on user_profiles (user_id);
