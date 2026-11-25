import { z } from 'zod';

import { LOCAL_SCHEMA_VERSION } from '../migrations';
import { isoDayOfWeek } from '../time';
import { TRACK_COLOR_KEYS, trackColorByIndex } from '../track-colors';

const id = z.string().min(1).max(255);
const instant = z.iso.datetime();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
});
const mondayDate = date.refine((value) => isoDayOfWeek(value) === 1);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const positive = z.number().int().positive();
const nonnegative = z.number().int().nonnegative();
const title = z.string().max(255).refine((value) => value.trim().length > 0);
const nullableText = z.string().nullable();
const flag = z.union([z.literal(0), z.literal(1)]);
const priority = z.enum(['LOW', 'MEDIUM', 'HIGH']);
const status = z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']);
const source = z.enum(['MANUAL', 'NATURAL_LANGUAGE', 'IMPORTED_CALENDAR', 'DERIVED_FROM_BEHAVIOR']);
const skipReason = z.enum(['NO_TIME', 'TIRED', 'TOO_HARD', 'DID_NOT_KNOW_WHAT_TO_DO', 'FORGOT', 'LOW_MOTIVATION', 'OTHER']);
const json = (kind: 'array' | 'object') => z.string().refine((value) => {
  try {
    const parsed: unknown = JSON.parse(value);
    return kind === 'array' ? Array.isArray(parsed) : parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
  } catch { return false; }
});
const trackColor = z.enum(TRACK_COLOR_KEYS);
const common = { id, workspace_id: id, created_at: instant, updated_at: instant };

// Fixed column allowlists are also the only SQL identifiers used by the adapter.
export const BACKUP_TABLE_SCHEMAS = {
  local_goals: z.strictObject({ ...common, title, description: nullableText, status, priority, color: trackColor, start_date: date.nullable(), target_date: date.nullable() }),
  local_areas: z.strictObject({ ...common, goal_id: id, title, description: nullableText, weight: positive, status }),
  local_habits: z.strictObject({ ...common, goal_id: id.nullable(), area_id: id.nullable(), title, description: nullableText,
    measurement_type: z.enum(['TIME', 'COUNT', 'BOOLEAN', 'OPTIONAL_RESULT']),
    frequency_type: z.enum(['DAILY', 'WEEKLY', 'TIMES_PER_WEEK', 'TIMES_PER_MONTH']),
    frequency_config: json('object').nullable(), normal_target: positive.nullable(), minimum_target: positive.nullable(),
    target_unit: z.enum(['MINUTES', 'HOURS', 'TASKS', 'TIMES']).nullable(), preferred_time_windows: json('array'), avoid_time_windows: json('array'), priority, active: flag }),
  local_tasks: z.strictObject({ ...common, goal_id: id.nullable(), area_id: id.nullable(), habit_id: id.nullable(), title, description: nullableText,
    task_type: z.enum(['DEEP_WORK', 'LIGHT_WORK', 'ROUTINE']), estimated_minutes: positive.nullable(), minimum_minutes: positive.nullable(),
    scheduled_start: instant.nullable(), scheduled_end: instant.nullable(), schedule_source: z.enum(['MANUAL', 'AI_PROPOSAL']).nullable(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED', 'ARCHIVED']), priority, skip_reason: skipReason.nullable(), completed_at: instant.nullable() }),
  local_availability_rules: z.strictObject({ ...common, day_of_week: positive.max(7), start_time: time, end_time: time, kind: z.enum(['AVAILABLE', 'PREFERRED', 'AVOID']), source, active: flag }),
  local_fixed_commitments: z.strictObject({ ...common, title, commitment_date: date.nullable(), day_of_week: positive.max(7).nullable(), start_time: time, end_time: time, source }),
  local_work_sessions: z.strictObject({ ...common, task_id: id.nullable(), task_title: nullableText, habit_id: id.nullable(), habit_title: nullableText,
    title: z.string().max(255).nullable(), goal_id: id.nullable(), goal_title: nullableText, started_at: instant, ended_at: instant.nullable(),
    duration_minutes: positive.max(1440).nullable(), focus_mode: z.enum(['SIMPLE', 'POMODORO']), planned_minutes: positive.max(1440).nullable(),
    focus_minutes: positive.max(180), short_break_minutes: positive.max(60), long_break_minutes: positive.max(180), cycles_before_long_break: positive.max(12),
    current_phase: z.enum(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK']), phase_started_at: instant, phase_elapsed_seconds: nonnegative, focused_seconds: nonnegative,
    completed_focus_cycles: nonnegative, paused_at: instant.nullable(), tracking_method: z.enum(['TIMER', 'MANUAL', 'IMPORTED']), result_note: z.string().max(2000).nullable(),
    completion_status: z.enum(['RUNNING', 'COMPLETED', 'ABANDONED']) }),
  local_habit_entries: z.strictObject({ ...common, habit_id: id, local_date: date, status: z.enum(['DONE', 'MINIMUM', 'SKIPPED']), value: nonnegative.nullable(), note: z.string().max(2000).nullable(), skip_reason: skipReason.nullable() }),
  local_habit_revisions: z.strictObject({ id, workspace_id: id, habit_id: id, version: positive, changed_fields: json('array'), previous_values: json('object'), new_values: json('object'),
    source: z.enum(['USER_UI', 'USER_NATURAL_LANGUAGE', 'AI_PROPOSAL_CONFIRMED', 'SYSTEM_MIGRATION']), created_at: instant }),
  local_goal_streak_norms: z.strictObject({ goal_id: id, effective_week: mondayDate, weekly_norm: positive.max(7).nullable() }),
};

export const WORKSPACE_SCHEMA = z.strictObject({ singleton_key: z.literal(1), id, timezone: z.string().min(1).refine((value) => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}), locale: z.enum(['en', 'ru']), onboarding_completed_at: instant.nullable(), created_at: instant, updated_at: instant });
export const PROFILE_SCHEMA = z.strictObject({ workspace_id: id, display_name: nullableText, planning_mode: nullableText, preferred_feedback_style: nullableText,
  default_session_minutes: positive.nullable(), minimum_session_minutes: positive.nullable(), created_at: instant, updated_at: instant });
export type BackupTable = keyof typeof BACKUP_TABLE_SCHEMAS;
export type BackupRow = Record<string, string | number | null>;
export const BACKUP_TABLES = Object.keys(BACKUP_TABLE_SCHEMAS) as BackupTable[];
/** Tables carrying `id` and `workspace_id` (also the 9-table set of pre-STR001 backups). */
export const WORKSPACE_OWNED_BACKUP_TABLES = BACKUP_TABLES.filter(
  (table) => table !== 'local_goal_streak_norms',
);
export const BACKUP_TABLE_ORDER: Record<BackupTable, string> = {
  local_goals: 'id',
  local_areas: 'id',
  local_habits: 'id',
  local_tasks: 'id',
  local_availability_rules: 'id',
  local_fixed_commitments: 'id',
  local_work_sessions: 'id',
  local_habit_entries: 'id',
  local_habit_revisions: 'id',
  local_goal_streak_norms: 'goal_id, effective_week',
};
export const MAX_BACKUP_BYTES = 32 * 1024 * 1024; // In-memory parsing safety, not a product/data quota.
export type BackupCounts = Record<BackupTable, number>;
export type BackupSnapshot = {
  workspace: { record: z.infer<typeof WORKSPACE_SCHEMA>; profile: z.infer<typeof PROFILE_SCHEMA>; theme_mode: 'system' | 'light' | 'dark' };
  domain_data: Record<BackupTable, BackupRow[]>;
};
export type BackupPayload = BackupSnapshot & { format: 'pps-backup'; schema_version: 1; database_schema_version: number; exported_at: string; app_version: string };
export type BackupDocument = BackupPayload & { integrity: { algorithm: 'SHA-256'; checksum: string; counts: BackupCounts } };

const legacyDomainShape = {
  local_goals: z.array(BACKUP_TABLE_SCHEMAS.local_goals), local_areas: z.array(BACKUP_TABLE_SCHEMAS.local_areas),
  local_habits: z.array(BACKUP_TABLE_SCHEMAS.local_habits), local_tasks: z.array(BACKUP_TABLE_SCHEMAS.local_tasks),
  local_availability_rules: z.array(BACKUP_TABLE_SCHEMAS.local_availability_rules), local_fixed_commitments: z.array(BACKUP_TABLE_SCHEMAS.local_fixed_commitments),
  local_work_sessions: z.array(BACKUP_TABLE_SCHEMAS.local_work_sessions), local_habit_entries: z.array(BACKUP_TABLE_SCHEMAS.local_habit_entries),
  local_habit_revisions: z.array(BACKUP_TABLE_SCHEMAS.local_habit_revisions),
};
const domainShape = {
  ...legacyDomainShape,
  local_goal_streak_norms: z.array(BACKUP_TABLE_SCHEMAS.local_goal_streak_norms),
};
const countsShape = Object.fromEntries(BACKUP_TABLES.map((table) => [table, nonnegative])) as Record<BackupTable, typeof nonnegative>;
const legacyCountsShape = Object.fromEntries(WORKSPACE_OWNED_BACKUP_TABLES.map((table) => [table, nonnegative])) as Record<Exclude<BackupTable, 'local_goal_streak_norms'>, typeof nonnegative>;
const commonDocumentShape = {
  format: z.literal('pps-backup'), schema_version: z.literal(1),
  exported_at: instant, app_version: z.string().min(1).max(100),
  workspace: z.strictObject({ record: WORKSPACE_SCHEMA, profile: PROFILE_SCHEMA, theme_mode: z.enum(['system', 'light', 'dark']) }),
};
const documentShape = {
  ...commonDocumentShape,
  integrity: z.strictObject({ algorithm: z.literal('SHA-256'), checksum: z.string().regex(/^[a-f0-9]{64}$/), counts: z.strictObject(countsShape) }),
};
const legacyDocumentShape = {
  ...commonDocumentShape,
  integrity: z.strictObject({ algorithm: z.literal('SHA-256'), checksum: z.string().regex(/^[a-f0-9]{64}$/), counts: z.strictObject(legacyCountsShape) }),
};
/** Files of database schema 5 and 6 lack the track colour (7) and streak norm history (STR001). */
export const PREVIOUS_DATABASE_SCHEMA_VERSIONS = [5, 6] as const;
export const BACKUP_SCHEMA = z.strictObject({
  ...documentShape, database_schema_version: z.literal(LOCAL_SCHEMA_VERSION),
  domain_data: z.strictObject(domainShape),
});
/** Early schema-7 backups created between DS203 and STR001 had goal colours without `local_goal_streak_norms`. */
export const BACKUP_SCHEMA_V7_WITHOUT_NORMS = z.strictObject({
  ...legacyDocumentShape, database_schema_version: z.literal(LOCAL_SCHEMA_VERSION),
  domain_data: z.strictObject(legacyDomainShape),
});

const goalsWithoutColor = z.array(BACKUP_TABLE_SCHEMAS.local_goals.omit({ color: true }));
export const BACKUP_SCHEMA_V6 = z.strictObject({
  ...legacyDocumentShape, database_schema_version: z.union(PREVIOUS_DATABASE_SCHEMA_VERSIONS.map((version) => z.literal(version)) as [z.ZodLiteral<5>, z.ZodLiteral<6>]),
  domain_data: z.strictObject({ ...legacyDomainShape, local_goals: goalsWithoutColor }),
});

/** Database schema 4 differs only by tasks without the direct `goal_id` track link (and no goal colour/streak norms). */
export const LEGACY_V4_DATABASE_SCHEMA_VERSION = 4;
export const BACKUP_SCHEMA_V4 = z.strictObject({
  ...legacyDocumentShape, database_schema_version: z.literal(LEGACY_V4_DATABASE_SCHEMA_VERSION),
  domain_data: z.strictObject({ ...legacyDomainShape, local_goals: goalsWithoutColor, local_tasks: z.array(BACKUP_TABLE_SCHEMAS.local_tasks.omit({ goal_id: true })) }),
});

/** Colours tracks by palette order from the oldest (created_at, then id), exactly like local migration 7. */
function withGoalColors(goals: z.infer<typeof goalsWithoutColor>) {
  const ranked = [...goals].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const colors = new Map(ranked.map((goal, index) => [goal.id, trackColorByIndex(index)]));
  return goals.map((goal) => ({ ...goal, color: colors.get(goal.id)! }));
}

/** Upgrades a verified early schema-7 document (written before STR001) in memory with empty streak norms. */
export function upgradeV7WithoutNorms(document: z.infer<typeof BACKUP_SCHEMA_V7_WITHOUT_NORMS>): BackupDocument {
  return {
    ...document,
    domain_data: { ...document.domain_data, local_goal_streak_norms: [] },
    integrity: { ...document.integrity, counts: { ...document.integrity.counts, local_goal_streak_norms: 0 } },
  } as BackupDocument;
}

/** Upgrades a verified schema-5/6 document in memory; integrity stays the one verified against the original file. */
export function upgradeV6Document(document: z.infer<typeof BACKUP_SCHEMA_V6>): BackupDocument {
  return {
    ...document, database_schema_version: LOCAL_SCHEMA_VERSION,
    domain_data: { ...document.domain_data, local_goals: withGoalColors(document.domain_data.local_goals), local_goal_streak_norms: [] },
    integrity: { ...document.integrity, counts: { ...document.integrity.counts, local_goal_streak_norms: 0 } },
  } as BackupDocument;
}

/**
 * Upgrades a verified schema-4 document in memory: each task gets the track of
 * its legacy area, exactly like local migration 5, then goals get colours.
 * Integrity stays the one that was verified against the original file.
 */
export function upgradeV4Document(document: z.infer<typeof BACKUP_SCHEMA_V4>): BackupDocument {
  const areaGoals = new Map(document.domain_data.local_areas.map((area) => [area.id, area.goal_id]));
  const local_tasks = document.domain_data.local_tasks.map((task) => ({
    ...task, goal_id: task.area_id === null ? null : (areaGoals.get(task.area_id) ?? null),
  }));
  const local_habits = document.domain_data.local_habits.map((habit) => ({
    ...habit, goal_id: habit.goal_id ?? (habit.area_id === null ? null : (areaGoals.get(habit.area_id) ?? null)),
  }));
  return {
    ...document, database_schema_version: LOCAL_SCHEMA_VERSION,
    domain_data: { ...document.domain_data, local_goals: withGoalColors(document.domain_data.local_goals), local_tasks, local_habits, local_goal_streak_norms: [] },
    integrity: { ...document.integrity, counts: { ...document.integrity.counts, local_goal_streak_norms: 0 } },
  } as BackupDocument;
}

/** Sorted object keys, unchanged array order, UTF-8 JSON digested by the platform port. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(object[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function backupCounts(
  snapshot: { domain_data: Partial<Record<BackupTable, BackupRow[]>> },
  tables: readonly BackupTable[] = BACKUP_TABLES,
): Record<string, number> {
  return Object.fromEntries(tables.map((table) => [table, (snapshot.domain_data[table] ?? []).length]));
}

export class BackupError extends Error {
  constructor(readonly code: 'invalid_backup' | 'backup_integrity' | 'backup_confirmation' | 'backup_active_session' | 'backup_transfer', message: string) {
    super(message); this.name = 'BackupError';
  }
}

/** Relationships/uniqueness and semantic constraints are checked before any DB write. */
export function validateBackupRelations(snapshot: BackupSnapshot): void {
  const { domain_data: data, workspace } = snapshot;
  const fail = () => { throw new BackupError('invalid_backup', 'The backup contains invalid records or relationships.'); };
  const sets = new Map(WORKSPACE_OWNED_BACKUP_TABLES.map((table) => [table, new Set(data[table].map((row) => row.id))]));
  if (workspace.profile.workspace_id !== workspace.record.id) fail();
  if (workspace.profile.minimum_session_minutes !== null && workspace.profile.default_session_minutes !== null && workspace.profile.minimum_session_minutes > workspace.profile.default_session_minutes) fail();
  for (const table of WORKSPACE_OWNED_BACKUP_TABLES) {
    if (sets.get(table)!.size !== data[table].length) fail();
    for (const row of data[table]) if (row.workspace_id !== workspace.record.id) fail();
  }
  const ref = (table: Exclude<BackupTable, 'local_goal_streak_norms'>, value: string | number | null) => { if (value !== null && !sets.get(table)!.has(value)) fail(); };
  const order = (a: string | number | null, b: string | number | null) => { if (a !== null && b !== null && a > b) fail(); };
  for (const row of data.local_goals) order(row.start_date, row.target_date);
  for (const row of data.local_areas) ref('local_goals', row.goal_id);
  for (const row of data.local_habits) {
    ref('local_goals', row.goal_id); ref('local_areas', row.area_id); order(row.minimum_target, row.normal_target);
  }
  const areaGoals = new Map(data.local_areas.map((area) => [area.id, area.goal_id]));
  for (const row of data.local_tasks) {
    ref('local_goals', row.goal_id); ref('local_areas', row.area_id); ref('local_habits', row.habit_id); order(row.minimum_minutes, row.estimated_minutes);
    // A legacy area may only point to the task's own track (spec §0.6).
    if (row.goal_id !== null && row.area_id !== null && areaGoals.get(row.area_id) !== row.goal_id) fail();
    if ((row.scheduled_start === null) !== (row.scheduled_end === null)) fail();
    if (row.scheduled_start !== null && Date.parse(String(row.scheduled_end)) <= Date.parse(String(row.scheduled_start))) fail();
    if ((row.status !== 'COMPLETED' && row.completed_at !== null) || (row.status !== 'SKIPPED' && row.skip_reason !== null)) fail();
  }
  for (const row of [...data.local_availability_rules, ...data.local_fixed_commitments]) if (String(row.end_time) <= String(row.start_time)) fail();
  for (const row of data.local_fixed_commitments) if ((row.commitment_date === null) === (row.day_of_week === null)) fail();
  const unique = (rows: BackupRow[], columns: string[]) => {
    const keys = rows.map((row) => JSON.stringify(columns.map((key) => row[key])));
    if (new Set(keys).size !== keys.length) fail();
  };
  unique(data.local_habit_entries, ['habit_id', 'local_date']);
  unique(data.local_habit_revisions, ['habit_id', 'version']);
  unique(data.local_goal_streak_norms, ['goal_id', 'effective_week']);
  for (const row of data.local_goal_streak_norms) {
    ref('local_goals', row.goal_id);
    if (typeof row.effective_week !== 'string' || !mondayDate.safeParse(row.effective_week).success) fail();
    if (row.weekly_norm !== null && (typeof row.weekly_norm !== 'number' || !Number.isInteger(row.weekly_norm) || row.weekly_norm < 1 || row.weekly_norm > 7)) fail();
  }
  for (const row of data.local_habit_entries) {
    ref('local_habits', row.habit_id);
    if (row.status === 'SKIPPED' ? row.value !== null : row.skip_reason !== null) fail();
  }
  for (const row of data.local_habit_revisions) ref('local_habits', row.habit_id);
  for (const row of data.local_work_sessions) {
    ref('local_tasks', row.task_id); ref('local_habits', row.habit_id);
    // goal_id/title are historical snapshots, deliberately not live foreign keys.
    if (row.completion_status === 'COMPLETED' && (row.ended_at === null || row.duration_minutes === null)) fail();
    if (row.ended_at !== null && Date.parse(String(row.ended_at)) < Date.parse(String(row.started_at))) fail();
    if (row.completion_status === 'RUNNING') throw new BackupError('backup_active_session', 'Finish or abandon the active session before managing backups.');
  }
}
