alter table work_sessions
    add column habit_id uuid references habits (id) on delete cascade;

create index ix_work_sessions_user_habit on work_sessions (user_id, habit_id);
