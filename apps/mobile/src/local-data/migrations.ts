import type { LocalDatabase, LocalSqlExecutor } from './database';

export type LocalMigration = {
  version: number;
  name: string;
  up: (database: LocalSqlExecutor) => Promise<void>;
};

const CREATE_MIGRATION_TABLE = `
  CREATE TABLE IF NOT EXISTS pps_schema_migrations (
    version INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
  );
`;

export const LOCAL_MIGRATIONS: readonly LocalMigration[] = [
  {
    version: 1,
    name: 'create_local_workspace_and_profile',
    up: async (database) => {
      await database.exec(`
        CREATE TABLE IF NOT EXISTS local_workspace (
          singleton_key INTEGER PRIMARY KEY NOT NULL DEFAULT 1
            CHECK (singleton_key = 1),
          id TEXT NOT NULL UNIQUE,
          timezone TEXT NOT NULL,
          locale TEXT NOT NULL CHECK (locale IN ('en', 'ru')),
          onboarding_completed_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS local_profile (
          workspace_id TEXT PRIMARY KEY NOT NULL,
          display_name TEXT,
          planning_mode TEXT,
          preferred_feedback_style TEXT,
          default_session_minutes INTEGER
            CHECK (default_session_minutes IS NULL OR default_session_minutes > 0),
          minimum_session_minutes INTEGER
            CHECK (minimum_session_minutes IS NULL OR minimum_session_minutes > 0),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK (
            minimum_session_minutes IS NULL
            OR default_session_minutes IS NULL
            OR minimum_session_minutes <= default_session_minutes
          ),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE
        );
      `);
    },
  },
  {
    version: 2,
    name: 'create_local_planning_entities',
    up: async (database) => {
      await database.exec(`
        CREATE TABLE IF NOT EXISTS local_goals (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 255),
          description TEXT,
          status TEXT NOT NULL DEFAULT 'ACTIVE'
            CHECK (status IN ('ACTIVE', 'COMPLETED', 'ARCHIVED')),
          priority TEXT NOT NULL DEFAULT 'MEDIUM'
            CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
          start_date TEXT,
          target_date TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK (target_date IS NULL OR start_date IS NULL OR target_date >= start_date),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS local_areas (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          goal_id TEXT NOT NULL,
          title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 255),
          description TEXT,
          weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0),
          status TEXT NOT NULL DEFAULT 'ACTIVE'
            CHECK (status IN ('ACTIVE', 'COMPLETED', 'ARCHIVED')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (goal_id) REFERENCES local_goals(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS local_habits (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          goal_id TEXT,
          area_id TEXT,
          title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 255),
          description TEXT,
          measurement_type TEXT NOT NULL DEFAULT 'TIME'
            CHECK (measurement_type IN ('TIME', 'COUNT', 'BOOLEAN', 'OPTIONAL_RESULT')),
          frequency_type TEXT NOT NULL DEFAULT 'DAILY'
            CHECK (frequency_type IN ('DAILY', 'WEEKLY', 'TIMES_PER_WEEK', 'TIMES_PER_MONTH')),
          frequency_config TEXT,
          normal_target INTEGER CHECK (normal_target IS NULL OR normal_target > 0),
          minimum_target INTEGER CHECK (minimum_target IS NULL OR minimum_target > 0),
          target_unit TEXT CHECK (
            target_unit IS NULL OR target_unit IN ('MINUTES', 'HOURS', 'TASKS', 'TIMES')
          ),
          preferred_time_windows TEXT NOT NULL DEFAULT '[]',
          avoid_time_windows TEXT NOT NULL DEFAULT '[]',
          priority TEXT NOT NULL DEFAULT 'MEDIUM'
            CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
          active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK (
            minimum_target IS NULL OR normal_target IS NULL OR minimum_target <= normal_target
          ),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (goal_id) REFERENCES local_goals(id) ON DELETE RESTRICT,
          FOREIGN KEY (area_id) REFERENCES local_areas(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS local_tasks (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          area_id TEXT,
          habit_id TEXT,
          title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 255),
          description TEXT,
          task_type TEXT NOT NULL DEFAULT 'DEEP_WORK'
            CHECK (task_type IN ('DEEP_WORK', 'LIGHT_WORK', 'ROUTINE')),
          estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes > 0),
          minimum_minutes INTEGER CHECK (minimum_minutes IS NULL OR minimum_minutes > 0),
          scheduled_start TEXT,
          scheduled_end TEXT,
          schedule_source TEXT CHECK (
            schedule_source IS NULL OR schedule_source IN ('MANUAL', 'AI_PROPOSAL')
          ),
          status TEXT NOT NULL DEFAULT 'TODO'
            CHECK (status IN (
              'TODO', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED', 'ARCHIVED'
            )),
          priority TEXT NOT NULL DEFAULT 'MEDIUM'
            CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
          skip_reason TEXT,
          completed_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK (
            minimum_minutes IS NULL
            OR estimated_minutes IS NULL
            OR minimum_minutes <= estimated_minutes
          ),
          CHECK (
            (scheduled_start IS NULL AND scheduled_end IS NULL)
            OR (scheduled_start IS NOT NULL AND scheduled_end > scheduled_start)
          ),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (area_id) REFERENCES local_areas(id) ON DELETE RESTRICT,
          FOREIGN KEY (habit_id) REFERENCES local_habits(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS local_availability_rules (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
          start_time TEXT NOT NULL,
          end_time TEXT NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('AVAILABLE', 'PREFERRED', 'AVOID')),
          source TEXT NOT NULL DEFAULT 'MANUAL'
            CHECK (source IN (
              'MANUAL', 'NATURAL_LANGUAGE', 'IMPORTED_CALENDAR', 'DERIVED_FROM_BEHAVIOR'
            )),
          active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK (end_time > start_time),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS local_fixed_commitments (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 255),
          commitment_date TEXT,
          day_of_week INTEGER CHECK (day_of_week IS NULL OR day_of_week BETWEEN 1 AND 7),
          start_time TEXT NOT NULL,
          end_time TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'MANUAL'
            CHECK (source IN (
              'MANUAL', 'NATURAL_LANGUAGE', 'IMPORTED_CALENDAR', 'DERIVED_FROM_BEHAVIOR'
            )),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK ((commitment_date IS NULL) != (day_of_week IS NULL)),
          CHECK (end_time > start_time),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS ix_local_goals_workspace_status
          ON local_goals (workspace_id, status);
        CREATE INDEX IF NOT EXISTS ix_local_areas_goal_status
          ON local_areas (goal_id, status);
        CREATE INDEX IF NOT EXISTS ix_local_tasks_workspace_status
          ON local_tasks (workspace_id, status);
        CREATE INDEX IF NOT EXISTS ix_local_tasks_area ON local_tasks (area_id);
        CREATE INDEX IF NOT EXISTS ix_local_tasks_habit ON local_tasks (habit_id);
        CREATE INDEX IF NOT EXISTS ix_local_tasks_schedule
          ON local_tasks (workspace_id, scheduled_start);
        CREATE INDEX IF NOT EXISTS ix_local_habits_workspace_active
          ON local_habits (workspace_id, active);
        CREATE INDEX IF NOT EXISTS ix_local_habits_goal ON local_habits (goal_id);
        CREATE INDEX IF NOT EXISTS ix_local_habits_area ON local_habits (area_id);
        CREATE INDEX IF NOT EXISTS ix_local_availability_workspace_day
          ON local_availability_rules (workspace_id, day_of_week, active);
        CREATE INDEX IF NOT EXISTS ix_local_commitments_workspace_date
          ON local_fixed_commitments (workspace_id, commitment_date);
        CREATE INDEX IF NOT EXISTS ix_local_commitments_workspace_day
          ON local_fixed_commitments (workspace_id, day_of_week);
      `);
    },
  },
  {
    version: 3,
    name: 'create_local_tracking_and_history',
    up: async (database) => {
      await database.exec(`
        CREATE TABLE IF NOT EXISTS local_work_sessions (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          task_id TEXT,
          task_title TEXT,
          habit_id TEXT,
          habit_title TEXT,
          title TEXT CHECK (title IS NULL OR length(title) <= 255),
          goal_id TEXT,
          goal_title TEXT,
          started_at TEXT NOT NULL,
          ended_at TEXT,
          duration_minutes INTEGER
            CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 1440),
          focus_mode TEXT NOT NULL CHECK (focus_mode IN ('SIMPLE', 'POMODORO')),
          planned_minutes INTEGER
            CHECK (planned_minutes IS NULL OR planned_minutes BETWEEN 1 AND 1440),
          focus_minutes INTEGER NOT NULL CHECK (focus_minutes BETWEEN 1 AND 180),
          short_break_minutes INTEGER NOT NULL CHECK (short_break_minutes BETWEEN 1 AND 60),
          long_break_minutes INTEGER NOT NULL CHECK (long_break_minutes BETWEEN 1 AND 180),
          cycles_before_long_break INTEGER NOT NULL
            CHECK (cycles_before_long_break BETWEEN 1 AND 12),
          current_phase TEXT NOT NULL
            CHECK (current_phase IN ('FOCUS', 'SHORT_BREAK', 'LONG_BREAK')),
          phase_started_at TEXT NOT NULL,
          phase_elapsed_seconds INTEGER NOT NULL DEFAULT 0
            CHECK (phase_elapsed_seconds >= 0),
          focused_seconds INTEGER NOT NULL DEFAULT 0 CHECK (focused_seconds >= 0),
          completed_focus_cycles INTEGER NOT NULL DEFAULT 0
            CHECK (completed_focus_cycles >= 0),
          paused_at TEXT,
          tracking_method TEXT NOT NULL
            CHECK (tracking_method IN ('TIMER', 'MANUAL', 'IMPORTED')),
          result_note TEXT CHECK (result_note IS NULL OR length(result_note) <= 2000),
          completion_status TEXT NOT NULL
            CHECK (completion_status IN ('RUNNING', 'COMPLETED', 'ABANDONED')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CHECK (
            completion_status != 'COMPLETED'
            OR (ended_at IS NOT NULL AND duration_minutes IS NOT NULL)
          ),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (task_id) REFERENCES local_tasks(id) ON DELETE RESTRICT,
          FOREIGN KEY (habit_id) REFERENCES local_habits(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS local_habit_entries (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          habit_id TEXT NOT NULL,
          local_date TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('DONE', 'MINIMUM', 'SKIPPED')),
          value INTEGER CHECK (value IS NULL OR value >= 0),
          note TEXT CHECK (note IS NULL OR length(note) <= 2000),
          skip_reason TEXT CHECK (
            skip_reason IS NULL OR skip_reason IN (
              'NO_TIME', 'TIRED', 'TOO_HARD', 'DID_NOT_KNOW_WHAT_TO_DO',
              'FORGOT', 'LOW_MOTIVATION', 'OTHER'
            )
          ),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (habit_id, local_date),
          CHECK (
            (status = 'SKIPPED' AND skip_reason IS NOT NULL AND value IS NULL)
            OR (status != 'SKIPPED' AND skip_reason IS NULL)
          ),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (habit_id) REFERENCES local_habits(id) ON DELETE RESTRICT
        );

        CREATE UNIQUE INDEX IF NOT EXISTS ux_local_work_sessions_running
          ON local_work_sessions (workspace_id)
          WHERE completion_status = 'RUNNING';
        CREATE INDEX IF NOT EXISTS ix_local_work_sessions_workspace_started
          ON local_work_sessions (workspace_id, started_at DESC);
        CREATE INDEX IF NOT EXISTS ix_local_work_sessions_task
          ON local_work_sessions (task_id);
        CREATE INDEX IF NOT EXISTS ix_local_work_sessions_habit
          ON local_work_sessions (habit_id);
        CREATE INDEX IF NOT EXISTS ix_local_habit_entries_workspace_date
          ON local_habit_entries (workspace_id, local_date);
        CREATE INDEX IF NOT EXISTS ix_local_habit_entries_habit_date
          ON local_habit_entries (habit_id, local_date);
      `);
    },
  },
  {
    version: 4,
    name: 'create_local_habit_revisions',
    up: async (database) => {
      await database.exec(`
        CREATE TABLE IF NOT EXISTS local_habit_revisions (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          habit_id TEXT NOT NULL,
          version INTEGER NOT NULL CHECK (version > 0),
          changed_fields TEXT NOT NULL,
          previous_values TEXT NOT NULL,
          new_values TEXT NOT NULL,
          source TEXT NOT NULL CHECK (source IN (
            'USER_UI', 'USER_NATURAL_LANGUAGE', 'AI_PROPOSAL_CONFIRMED', 'SYSTEM_MIGRATION'
          )),
          created_at TEXT NOT NULL,
          UNIQUE (habit_id, version),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (habit_id) REFERENCES local_habits(id) ON DELETE CASCADE
        );
      `);
    },
  },
  {
    // Spec v3.2 §0.6: a track (goal) is the single grouping level. Tasks link to
    // it directly; legacy area links are resolved once into the track they meant.
    version: 5,
    name: 'link_tasks_to_goals',
    up: async (database) => {
      await database.exec(`
        ALTER TABLE local_tasks ADD COLUMN goal_id TEXT
          REFERENCES local_goals(id) ON DELETE RESTRICT;

        UPDATE local_tasks
          SET goal_id = (
            SELECT area.goal_id FROM local_areas area WHERE area.id = local_tasks.area_id
          )
          WHERE goal_id IS NULL AND area_id IS NOT NULL;

        UPDATE local_habits
          SET goal_id = (
            SELECT area.goal_id FROM local_areas area WHERE area.id = local_habits.area_id
          )
          WHERE goal_id IS NULL AND area_id IS NOT NULL;

        CREATE INDEX IF NOT EXISTS ix_local_tasks_goal ON local_tasks (goal_id);
      `);
    },
  },
  {
    // A skip no longer needs a reason (owner decision 2026-10-18). SQLite cannot
    // change a CHECK in place, so the table is rebuilt with every row copied.
    version: 6,
    name: 'optional_habit_skip_reason',
    up: async (database) => {
      await database.exec(`
        CREATE TABLE local_habit_entries_v6 (
          id TEXT PRIMARY KEY NOT NULL,
          workspace_id TEXT NOT NULL,
          habit_id TEXT NOT NULL,
          local_date TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('DONE', 'MINIMUM', 'SKIPPED')),
          value INTEGER CHECK (value IS NULL OR value >= 0),
          note TEXT CHECK (note IS NULL OR length(note) <= 2000),
          skip_reason TEXT CHECK (
            skip_reason IS NULL OR skip_reason IN (
              'NO_TIME', 'TIRED', 'TOO_HARD', 'DID_NOT_KNOW_WHAT_TO_DO',
              'FORGOT', 'LOW_MOTIVATION', 'OTHER'
            )
          ),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (habit_id, local_date),
          CHECK (
            (status = 'SKIPPED' AND value IS NULL)
            OR (status != 'SKIPPED' AND skip_reason IS NULL)
          ),
          FOREIGN KEY (workspace_id) REFERENCES local_workspace(id) ON DELETE CASCADE,
          FOREIGN KEY (habit_id) REFERENCES local_habits(id) ON DELETE RESTRICT
        );

        INSERT INTO local_habit_entries_v6 (
          id, workspace_id, habit_id, local_date, status, value, note, skip_reason, created_at, updated_at
        )
        SELECT id, workspace_id, habit_id, local_date, status, value, note, skip_reason, created_at, updated_at
          FROM local_habit_entries;

        DROP TABLE local_habit_entries;
        ALTER TABLE local_habit_entries_v6 RENAME TO local_habit_entries;

        CREATE INDEX IF NOT EXISTS ix_local_habit_entries_workspace_date
          ON local_habit_entries (workspace_id, local_date);
        CREATE INDEX IF NOT EXISTS ix_local_habit_entries_habit_date
          ON local_habit_entries (habit_id, local_date);
      `);
    },
  },
  {
    // Track colour (DS203): a palette key per track, existing tracks coloured in palette
    // order from the oldest. The norm history stays empty until the streak work uses it.
    version: 7,
    name: 'track_color_and_streak_norms',
    up: async (database) => {
      await database.exec(`
        ALTER TABLE local_goals ADD COLUMN color TEXT NOT NULL DEFAULT 'teal'
          CHECK (color IN ('teal', 'green', 'amber', 'orange', 'rose', 'violet', 'brown', 'slate'));

        UPDATE local_goals SET color = CASE (
          SELECT COUNT(*) FROM local_goals older
            WHERE older.created_at < local_goals.created_at
              OR (older.created_at = local_goals.created_at AND older.id < local_goals.id)
        ) % 8
          WHEN 0 THEN 'teal' WHEN 1 THEN 'green' WHEN 2 THEN 'amber' WHEN 3 THEN 'orange'
          WHEN 4 THEN 'rose' WHEN 5 THEN 'violet' WHEN 6 THEN 'brown' ELSE 'slate'
        END;

        CREATE TABLE IF NOT EXISTS local_goal_streak_norms (
          goal_id TEXT NOT NULL REFERENCES local_goals(id) ON DELETE CASCADE,
          effective_week TEXT NOT NULL,
          weekly_norm INTEGER CHECK (weekly_norm IS NULL OR weekly_norm BETWEEN 1 AND 7),
          PRIMARY KEY (goal_id, effective_week)
        );
      `);
    },
  },
];

export const LOCAL_SCHEMA_VERSION = LOCAL_MIGRATIONS.at(-1)?.version ?? 0;

type AppliedMigrationRow = {
  version: number;
  name: string;
};

function validateMigrationPlan(migrations: readonly LocalMigration[]): void {
  migrations.forEach((migration, index) => {
    const expectedVersion = index + 1;
    if (migration.version !== expectedVersion) {
      throw new Error(
        `Local migration versions must be contiguous from 1; expected ${expectedVersion}, got ${migration.version}.`,
      );
    }
  });
}

function validateAppliedMigrations(
  applied: readonly AppliedMigrationRow[],
  migrations: readonly LocalMigration[],
): void {
  applied.forEach((row, index) => {
    const expectedVersion = index + 1;
    if (row.version !== expectedVersion) {
      throw new Error(
        `Local migration history is not contiguous; expected ${expectedVersion}, got ${row.version}.`,
      );
    }
    const expected = migrations[row.version - 1];
    if (!expected) {
      throw new Error(
        `Local database schema ${row.version} is newer than this app (${migrations.length}).`,
      );
    }
    if (expected.name !== row.name) {
      throw new Error(
        `Local migration ${row.version} has unexpected name "${row.name}" (expected "${expected.name}").`,
      );
    }
  });
}

export async function migrateLocalDatabase(
  database: LocalDatabase,
  migrations: readonly LocalMigration[] = LOCAL_MIGRATIONS,
  clock: () => string = () => new Date().toISOString(),
): Promise<number> {
  validateMigrationPlan(migrations);
  await database.exec(CREATE_MIGRATION_TABLE);

  const applied = await database.all<AppliedMigrationRow>(
    'SELECT version, name FROM pps_schema_migrations ORDER BY version',
  );
  validateAppliedMigrations(applied, migrations);

  const appliedVersions = new Set(applied.map((row) => row.version));
  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) continue;

    await database.transaction(async (transaction) => {
      const existing = await transaction.first<AppliedMigrationRow>(
        'SELECT version, name FROM pps_schema_migrations WHERE version = ?',
        [migration.version],
      );
      if (existing) {
        if (existing.name !== migration.name) {
          throw new Error(
            `Local migration ${migration.version} has unexpected name "${existing.name}".`,
          );
        }
        return;
      }

      await migration.up(transaction);
      await transaction.run(
        'INSERT INTO pps_schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.name, clock()],
      );
      await transaction.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }

  return migrations.at(-1)?.version ?? 0;
}
