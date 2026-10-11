alter table habits add column goal_id uuid references goals (id) on delete set null;

create index ix_habits_user_goal on habits (user_id, goal_id);
