ALTER TABLE tasks
    ADD COLUMN habit_id uuid REFERENCES habits(id) ON DELETE SET NULL,
    ADD COLUMN schedule_source varchar(32);

ALTER TABLE tasks
    ADD CONSTRAINT ck_tasks_schedule_source
    CHECK (schedule_source IS NULL OR schedule_source IN ('MANUAL', 'AI_PROPOSAL'));

CREATE INDEX ix_tasks_user_habit ON tasks (user_id, habit_id);
