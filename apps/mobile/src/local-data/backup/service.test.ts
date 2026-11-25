import { createTestLocalData } from '../testing/test-local-data';
import { LocalBackupService } from './service';
import { BACKUP_TABLES, WORKSPACE_OWNED_BACKUP_TABLES, backupCounts, canonicalJson, type BackupCounts, type BackupDocument } from './schema';

declare const require: (moduleName: string) => unknown;
const { createHash } = require('node:crypto') as { createHash: (algorithm: string) => { update: (text: string, encoding: string) => { digest: (encoding: string) => string } } };
const digest = async (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const service = (data: Awaited<ReturnType<typeof createTestLocalData>>) => new LocalBackupService(data.repositories.backup, digest, data.clock);

async function populatedData() {
  const data = await createTestLocalData({ now: '2026-10-12T12:00:00.000Z', timezone: 'Asia/Almaty', locale: 'ru' });
  const { planning, tracking, workspace } = data.repositories;
  await workspace.update({ profile: { displayName: 'Серік', planningMode: 'ASSISTED', preferredFeedbackStyle: 'DIRECT', defaultSessionMinutes: 30, minimumSessionMinutes: 10 } });
  const goal = await planning.createGoal({ title: 'Изучить Java', startDate: '2026-10-12', targetDate: '2027-01-01' });
  const area = await planning.createArea({ goalId: goal.id, title: 'Backend', weight: 2 });
  const habit = await planning.createHabit({ goalId: goal.id, areaId: area.id, title: 'Practice', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 30, minimumTarget: 10 });
  const task = await planning.createTask({ habitId: habit.id, areaId: area.id, title: 'SQLite', estimatedMinutes: 30, minimumMinutes: 10,
    scheduledStart: '2026-10-12T15:00:00.000Z', scheduledEnd: '2026-10-12T15:30:00.000Z', scheduleSource: 'MANUAL' });
  await planning.createAvailabilityRule({ dayOfWeek: 1, startTime: '09:00', endTime: '18:00', kind: 'AVAILABLE', source: 'MANUAL' });
  await planning.createFixedCommitment({ title: 'Work', dayOfWeek: 1, startTime: '10:00', endTime: '11:00', source: 'MANUAL' });
  await planning.createFixedCommitment({ title: 'Appointment', date: '2026-10-13', startTime: '10:00', endTime: '11:00', source: 'MANUAL' });
  await tracking.createManualSession({ taskId: task.id, durationMinutes: 30, resultNote: 'Finished' });
  await tracking.upsertHabitEntry({ habitId: habit.id, localDate: '2026-10-12', status: 'DONE', value: 30 });
  await planning.updateHabit(habit.id, { normalTarget: 45 });
  await planning.setGoalStreakNorm(goal.id, '2026-10-12', 3);
  return data;
}

async function changedBackup(text: string, change: (document: BackupDocument) => void, legacyNoNorms = false) {
  const document = JSON.parse(text) as BackupDocument;
  change(document);
  const { integrity, ...payload } = document;
  integrity.checksum = await digest(canonicalJson(payload));
  integrity.counts = backupCounts(
    document,
    legacyNoNorms ? WORKSPACE_OWNED_BACKUP_TABLES : BACKUP_TABLES,
  ) as BackupCounts;
  return JSON.stringify(document);
}

describe('LocalBackupService / real SQLite', () => {
  it('round-trips all product tables, stable ids, relationships, history and preferences into a different device workspace', async () => {
    const original = await populatedData();
    const target = await createTestLocalData();
    await target.repositories.planning.createGoal({ title: 'Old data to replace' });
    const file = await service(original).export('1.0.0', 'dark');
    const before = await target.repositories.backup.snapshot('system');
    const preview = await service(target).preview(`\uFEFF${file}`);
    expect(preview.totalRecords).toBe(11);
    expect(BACKUP_TABLES.every((table) => preview.counts[table] > 0)).toBe(true);
    expect(await target.repositories.backup.snapshot('system')).toEqual(before);
    const restored = await service(target).restore(file, true);
    expect(restored.theme_mode).toBe('dark');
    expect(await target.repositories.backup.snapshot('dark')).toEqual(await original.repositories.backup.snapshot('dark'));
    expect(await target.repositories.workspace.get()).toEqual(await original.repositories.workspace.get());
    expect(await target.repositories.tracking.listSessions()).toEqual(await original.repositories.tracking.listSessions());
    expect(await target.repositories.planning.listGoalStreakNorms()).toEqual(await original.repositories.planning.listGoalStreakNorms());
    expect(await target.database.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('exports only allowlisted product data; no migrations, provider credentials, query/secure-store caches', async () => {
    const data = await populatedData();
    await data.database.exec('CREATE TABLE provider_credentials (secret TEXT);');
    await data.database.run('INSERT INTO provider_credentials VALUES (?)', ['DO_NOT_EXPORT_ME']);
    const file = await service(data).export('1.0.0', 'system');
    expect(file).not.toMatch(/DO_NOT_EXPORT_ME|pps_schema_migrations|provider_credentials|accessToken|refreshToken/);
    const parsed = JSON.parse(file) as BackupDocument;
    expect(parsed.integrity.algorithm).toBe('SHA-256');
    const { integrity, ...payload } = parsed;
    expect(integrity.checksum).toBe(await digest(canonicalJson(payload)));
  });

  it('requires explicit confirmation for replacement and deletion', async () => {
    const data = await populatedData();
    const file = await service(data).export('1.0.0', 'system');
    await expect(service(data).restore(file, false)).rejects.toMatchObject({ code: 'backup_confirmation' });
    await expect(service(data).deleteAll(false)).rejects.toMatchObject({ code: 'backup_confirmation' });
    expect(await service(data).export('1.0.0', 'system')).toBe(file);
  });

  it.each([
    ['unknown format', (doc: BackupDocument) => { (doc as unknown as { format: string }).format = 'other'; }],
    ['future backup schema', (doc: BackupDocument) => { (doc as unknown as { schema_version: number }).schema_version = 2; }],
    ['future DB schema', (doc: BackupDocument) => { doc.database_schema_version = 100; }],
    ['unknown secrets', (doc: BackupDocument) => { Object.assign(doc, { api_key: 'secret' }); }],
    ['unknown row columns', (doc: BackupDocument) => { Object.assign(doc.domain_data.local_goals[0], { token: 'secret' }); }],
    ['foreign workspace', (doc: BackupDocument) => { doc.domain_data.local_goals[0].workspace_id = 'other'; }],
    ['dangling link', (doc: BackupDocument) => { doc.domain_data.local_areas[0].goal_id = 'missing'; }],
    ['task track outside its area', (doc: BackupDocument) => {
      const other = { ...doc.domain_data.local_goals[0], id: 'other-track' };
      doc.domain_data.local_goals.push(other);
      doc.domain_data.local_tasks[0].goal_id = other.id;
    }],
    ['duplicate id', (doc: BackupDocument) => { doc.domain_data.local_goals.push({ ...doc.domain_data.local_goals[0] }); }],
    ['duplicate daily entry', (doc: BackupDocument) => { doc.domain_data.local_habit_entries.push({ ...doc.domain_data.local_habit_entries[0], id: 'duplicate' }); }],
    ['invalid date', (doc: BackupDocument) => { doc.domain_data.local_goals[0].target_date = '2026-02-30'; }],
    ['invalid duration', (doc: BackupDocument) => { doc.domain_data.local_tasks[0].estimated_minutes = -1; }],
    ['invalid window', (doc: BackupDocument) => { doc.domain_data.local_tasks[0].scheduled_end = doc.domain_data.local_tasks[0].scheduled_start; }],
    ['invalid profile', (doc: BackupDocument) => { doc.workspace.profile.minimum_session_minutes = 1000; }],
    ['invalid JSON history', (doc: BackupDocument) => { doc.domain_data.local_habit_revisions[0].changed_fields = '{}'; }],
    ['running session', (doc: BackupDocument) => { doc.domain_data.local_work_sessions[0].completion_status = 'RUNNING'; }],
    ['non-Monday streak norm week', (doc: BackupDocument) => { doc.domain_data.local_goal_streak_norms[0].effective_week = '2026-10-13'; }],
    ['out-of-range streak norm', (doc: BackupDocument) => { doc.domain_data.local_goal_streak_norms[0].weekly_norm = 8; }],
    ['duplicate streak norm key', (doc: BackupDocument) => { doc.domain_data.local_goal_streak_norms.push({ ...doc.domain_data.local_goal_streak_norms[0] }); }],
    ['dangling streak norm goal', (doc: BackupDocument) => { doc.domain_data.local_goal_streak_norms[0].goal_id = 'missing'; }],
    ['extra workspace_id on streak norm', (doc: BackupDocument) => { Object.assign(doc.domain_data.local_goal_streak_norms[0], { workspace_id: doc.workspace.record.id }); }],
  ])('rejects %s before any write', async (_name, change) => {
    const data = await populatedData();
    const good = await service(data).export('1.0.0', 'system');
    const bad = await changedBackup(good, change);
    await expect(service(data).preview(bad)).rejects.toBeInstanceOf(Error);
    await expect(service(data).restore(bad, true)).rejects.toBeInstanceOf(Error);
    expect(await service(data).export('1.0.0', 'system')).toBe(good);
  });

  it('restores a verified database-schema-4 backup, linking tasks to the track of their legacy area', async () => {
    const original = await populatedData();
    const target = await createTestLocalData();
    const current = await service(original).export('1.0.0', 'system');
    // A file written before migration 5: no task track link, no goal colours, no streak norms, schema 4.
    const legacy = await changedBackup(current, (doc) => {
      doc.database_schema_version = 4;
      for (const goal of doc.domain_data.local_goals) delete (goal as Record<string, unknown>).color;
      for (const task of doc.domain_data.local_tasks) delete (task as Record<string, unknown>).goal_id;
      delete (doc.domain_data as Record<string, unknown>).local_goal_streak_norms;
    }, true);

    const preview = await service(target).preview(legacy);
    expect(preview.document.database_schema_version).toBe(7);
    expect(preview.document.domain_data.local_goals[0].color).toBe('teal');
    expect(preview.document.domain_data.local_goal_streak_norms).toEqual([]);
    expect(preview.counts.local_goal_streak_norms).toBe(0);
    const [area] = preview.document.domain_data.local_areas;
    expect(preview.document.domain_data.local_tasks[0].goal_id).toBe(area.goal_id);

    await service(target).restore(legacy, true);
    const [task] = await target.repositories.planning.listTasks();
    expect(task.goalId).toBe(area.goal_id);
    expect(await target.repositories.planning.listGoalStreakNorms()).toEqual([]);
    expect(await target.database.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('restores a schema-5 file as written, colouring tracks: schema 6 only made the skip reason optional', async () => {
    const original = await populatedData();
    const target = await createTestLocalData();
    const previous = await changedBackup(await service(original).export('1.0.0', 'system'), (doc) => {
      doc.database_schema_version = 5;
      for (const goal of doc.domain_data.local_goals) delete (goal as Record<string, unknown>).color;
      delete (doc.domain_data as Record<string, unknown>).local_goal_streak_norms;
    }, true);

    await service(target).restore(previous, true);

    expect(await service(target).export('1.0.0', 'system')).toContain('"database_schema_version": 7');
    expect(await target.repositories.planning.listTasks()).toEqual(await original.repositories.planning.listTasks());
  });

  it('upgrades a schema-6 file in memory: tracks get palette colours from the oldest, integrity is checked on the original', async () => {
    const original = await populatedData();
    const target = await createTestLocalData();
    const { planning } = original.repositories;
    for (const title of ['B', 'C']) await planning.createGoal({ title });
    const ranked = await planning.listGoals();
    const v6 = await changedBackup(await service(original).export('1.0.0', 'system'), (doc) => {
      doc.database_schema_version = 6;
      for (const goal of doc.domain_data.local_goals) delete (goal as Record<string, unknown>).color;
      delete (doc.domain_data as Record<string, unknown>).local_goal_streak_norms;
    }, true);

    const preview = await service(target).preview(v6);
    expect(preview.document.database_schema_version).toBe(7);
    expect(ranked.map((goal) => goal.id).map((id) => preview.document.domain_data.local_goals.find((goal) => goal.id === id)?.color)).toEqual(['teal', 'green', 'amber']);
    await service(target).restore(v6, true);
    expect((await target.repositories.planning.listGoals()).map((goal) => goal.color)).toEqual(['teal', 'green', 'amber']);
    const tampered = JSON.parse(v6) as BackupDocument;
    tampered.domain_data.local_goals[0].title = 'Changed';
    await expect(service(target).preview(JSON.stringify(tampered))).rejects.toMatchObject({ code: 'backup_integrity' });
    // A schema-7 file must carry the colour.
    const noColor = await changedBackup(await service(original).export('1.0.0', 'system'), (doc) => { delete (doc.domain_data.local_goals[0] as Record<string, unknown>).color; });
    await expect(service(target).preview(noColor)).rejects.toMatchObject({ code: 'invalid_backup' });
  });

  it('restores a pre-STR001 schema-7 backup without local_goal_streak_norms', async () => {
    const original = await populatedData();
    const target = await createTestLocalData();
    const earlyV7 = await changedBackup(await service(original).export('1.0.0', 'system'), (doc) => {
      delete (doc.domain_data as Record<string, unknown>).local_goal_streak_norms;
    }, true);

    const preview = await service(target).preview(earlyV7);
    expect(preview.document.domain_data.local_goal_streak_norms).toEqual([]);
    expect(preview.counts.local_goal_streak_norms).toBe(0);
    await service(target).restore(earlyV7, true);
    expect(await target.repositories.planning.listGoalStreakNorms()).toEqual([]);
    expect(await target.database.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it.each([['a name outside the palette', 'blue'], ['a hex value', '#FF0000']])('rejects a schema-7 file whose track colour is %s', async (_name, color) => {
    const data = await populatedData();
    const bad = await changedBackup(await service(data).export('1.0.0', 'system'), (doc) => { (doc.domain_data.local_goals[0] as Record<string, unknown>).color = color; });
    await expect(service(data).preview(bad)).rejects.toMatchObject({ code: 'invalid_backup' });
  });

  it('keeps track colours through a schema-7 export and restore', async () => {
    const original = await populatedData();
    const { planning } = original.repositories;
    await planning.createGoal({ title: 'Second', color: 'violet' });
    await planning.createGoal({ title: 'Third', color: 'slate' });
    const target = await createTestLocalData();
    await service(target).restore(await service(original).export('1.0.0', 'system'), true);
    const colors = async (data: typeof original) => (await data.repositories.planning.listGoals()).map((goal) => [goal.id, goal.color]);
    expect(await colors(target)).toEqual(await colors(original));
    expect((await colors(target)).map(([, color]) => color).sort()).toEqual(['slate', 'teal', 'violet']);
  });

  it('rejects a schema-4 file that already carries schema-5 task links', async () => {
    const data = await populatedData();
    const current = await service(data).export('1.0.0', 'system');
    const mixed = await changedBackup(current, (doc) => { doc.database_schema_version = 4; });
    await expect(service(data).preview(mixed)).rejects.toMatchObject({ code: 'invalid_backup' });
  });

  it('rejects damaged JSON, changed payloads and inaccurate counts without a write', async () => {
    const data = await populatedData();
    const good = await service(data).export('1.0.0', 'system');
    await expect(service(data).preview('{oops')).rejects.toMatchObject({ code: 'invalid_backup' });
    await expect(service(data).preview(good.replace('Изучить Java', 'Changed title'))).rejects.toMatchObject({ code: 'backup_integrity' });
    const document = JSON.parse(good) as BackupDocument;
    document.integrity.counts.local_goals = 999;
    await expect(service(data).restore(JSON.stringify(document), true)).rejects.toMatchObject({ code: 'backup_integrity' });
    expect(await service(data).export('1.0.0', 'system')).toBe(good);
  });

  it('rolls back every deleted/reinserted row when a mid-import SQLite write fails', async () => {
    const original = await populatedData();
    const target = await populatedData();
    await target.repositories.planning.createGoal({ title: 'Must survive' });
    const before = await service(target).export('1.0.0', 'system');
    await target.database.exec("CREATE TRIGGER fail_backup BEFORE INSERT ON local_habits BEGIN SELECT RAISE(ABORT, 'simulated disk failure'); END;");
    await expect(service(target).restore(await service(original).export('1.0.0', 'dark'), true)).rejects.toThrow('simulated disk failure');
    expect(await service(target).export('1.0.0', 'system')).toBe(before);
  });

  it('deletes product data atomically, retains migrations and starts fresh onboarding with a new technical id', async () => {
    const data = await populatedData();
    const before = await data.repositories.workspace.get();
    const migrations = await data.database.all('SELECT * FROM pps_schema_migrations');
    await service(data).deleteAll(true);
    const after = await data.repositories.workspace.get();
    expect(after?.id).not.toBe(before?.id);
    expect(after).toMatchObject({ locale: 'ru', timezone: 'Asia/Almaty', onboardingCompletedAt: null, profile: { displayName: null } });
    const snapshot = await data.repositories.backup.snapshot('system');
    expect(Object.values(backupCounts(snapshot)).every((count) => count === 0)).toBe(true);
    expect(await data.database.all('SELECT * FROM pps_schema_migrations')).toEqual(migrations);
  });

  it('rolls back deletion when recreating the empty workspace fails', async () => {
    const data = await populatedData();
    const before = await service(data).export('1.0.0', 'system');
    await data.database.exec("CREATE TRIGGER fail_delete BEFORE INSERT ON local_profile BEGIN SELECT RAISE(ABORT, 'simulated disk failure'); END;");
    await expect(service(data).deleteAll(true)).rejects.toThrow('simulated disk failure');
    expect(await service(data).export('1.0.0', 'system')).toBe(before);
  });

  it('guards export/replace/delete inside their transaction if a session starts after preview', async () => {
    const data = await populatedData();
    const file = await service(data).export('1.0.0', 'system');
    await service(data).preview(file);
    const session = await data.repositories.tracking.startSession({ title: 'Keep running' });
    for (const operation of [() => service(data).export('1.0.0', 'system'), () => service(data).restore(file, true), () => service(data).deleteAll(true)]) {
      await expect(operation()).rejects.toMatchObject({ code: 'backup_active_session' });
    }
    expect((await data.repositories.tracking.getActiveSession())?.id).toBe(session.id);
  });

  it('can export a legitimately completed immediate session without changing duration or history', async () => {
    const data = await populatedData();
    const active = await data.repositories.tracking.startSession({ title: 'Immediate' });
    await data.repositories.tracking.completeSession(active.id);
    await expect(service(data).export('1.0.0', 'system')).resolves.toContain('Immediate');
  });
});
