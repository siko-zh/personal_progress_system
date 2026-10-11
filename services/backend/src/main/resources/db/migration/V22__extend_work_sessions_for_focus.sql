alter table work_sessions
    add column title varchar(255),
    add column focus_mode varchar(32) not null default 'SIMPLE',
    add column planned_minutes int,
    add column focus_minutes int not null default 25,
    add column short_break_minutes int not null default 5,
    add column long_break_minutes int not null default 15,
    add column cycles_before_long_break int not null default 4,
    add column current_phase varchar(32) not null default 'FOCUS',
    add column phase_started_at timestamptz,
    add column phase_elapsed_seconds int not null default 0,
    add column focused_seconds int not null default 0,
    add column completed_focus_cycles int not null default 0,
    add column paused_at timestamptz;

update work_sessions
set phase_started_at = started_at
where phase_started_at is null;

update work_sessions
set focused_seconds = duration_minutes * 60,
    phase_elapsed_seconds = duration_minutes * 60
where duration_minutes is not null;

alter table work_sessions
    alter column phase_started_at set not null,
    add constraint ck_work_sessions_focus_mode check (focus_mode in ('SIMPLE', 'POMODORO')),
    add constraint ck_work_sessions_phase check (current_phase in ('FOCUS', 'SHORT_BREAK', 'LONG_BREAK')),
    add constraint ck_work_sessions_planned_minutes check (planned_minutes is null or planned_minutes between 1 and 1440),
    add constraint ck_work_sessions_focus_minutes check (focus_minutes between 1 and 180),
    add constraint ck_work_sessions_short_break_minutes check (short_break_minutes between 1 and 60),
    add constraint ck_work_sessions_long_break_minutes check (long_break_minutes between 1 and 180),
    add constraint ck_work_sessions_cycles check (cycles_before_long_break between 1 and 12),
    add constraint ck_work_sessions_phase_elapsed check (phase_elapsed_seconds >= 0),
    add constraint ck_work_sessions_focused_seconds check (focused_seconds >= 0),
    add constraint ck_work_sessions_completed_cycles check (completed_focus_cycles >= 0);
