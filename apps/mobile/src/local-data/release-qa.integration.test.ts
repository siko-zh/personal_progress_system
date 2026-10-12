import { loadMomentumDetail } from '@/features/progress/progress-read-model';
import { localLaunchDestination, savePersonalization } from '@/features/profile/personalization';
import { bootstrapLocalData, type LocalDataContext } from './bootstrap';
import { LocalBackupService } from './backup/service';
import { getPlanningModel } from './ai/model';
import { LOCAL_MIGRATIONS, LOCAL_SCHEMA_VERSION } from './migrations';
import { NodeSqliteLocalDatabase } from './testing/node-sqlite-database';

const fs = jest.requireActual<{
  mkdtempSync(prefix: string): string;
  rmSync(path: string, options: { recursive: boolean; force: boolean }): void;
}>('node:fs');
const path = jest.requireActual<{ join(...parts: string[]): string; resolve(value: string): string; dirname(value: string): string; basename(value: string): string }>('node:path');
const os = jest.requireActual<{ tmpdir(): string }>('node:os');
const crypto = jest.requireActual<{ createHash(algorithm: string): { update(text: string): { digest(encoding: string): string } } }>('node:crypto');
const digest = async (text: string) => crypto.createHash('sha256').update(text).digest('hex');

describe('local-first disk persistence release checks (host SQLite, not native-device evidence)', () => {
  let directory: string;
  let now: string;
  let sequence: number;
  const connections = new Set<NodeSqliteLocalDatabase>();
  const clock = () => now;
  const idFactory = () => `release-record-${++sequence}`;
  const service = (context: LocalDataContext) => new LocalBackupService(context.repositories.backup, digest, clock);

  function open(filename = 'pps.db') {
    const database = new NodeSqliteLocalDatabase(path.join(directory, filename));
    connections.add(database);
    return database;
  }
  function close(database: NodeSqliteLocalDatabase) { database.close(); connections.delete(database); }
  const boot = (database: NodeSqliteLocalDatabase) => bootstrapLocalData(async () => database, { repositoryClock: clock, migrationClock: clock, idFactory });
  async function seed(context: LocalDataContext) {
    await context.repositories.workspace.create({ timezone: 'Asia/Almaty', locale: 'ru' });
    await savePersonalization(context, { displayName: 'Тестовая система', goalTitle: 'Изучать SQLite', defaultSessionMinutes: '30', minimumSessionMinutes: '10',
      planningMode: 'ASSISTED', preferredFeedbackStyle: 'SUPPORTIVE', timezone: 'Asia/Almaty' }, true);
    const goal = (await context.repositories.planning.listGoals())[0];
    const area = await context.repositories.planning.createArea({ goalId: goal.id, title: 'Practice' });
    const habit = await context.repositories.planning.createHabit({ areaId: area.id, goalId: goal.id, title: 'Read', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 30, minimumTarget: 10 });
    const task = await context.repositories.planning.createTask({ habitId: habit.id, areaId: area.id, title: 'Read chapter' });
    await context.repositories.tracking.createManualSession({ taskId: task.id, startedAt: now, durationMinutes: 30, resultNote: 'Finished chapter' });
    await context.repositories.tracking.upsertHabitEntry({ habitId: habit.id, localDate: '2026-10-13', status: 'DONE', value: 30 });
    await context.repositories.planning.updateHabit(habit.id, { normalTarget: 45 });
    return { goal, area, habit, task };
  }

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_AI_RELAY_URL;
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pps-lf010-'));
    now = '2026-10-13T12:00:00.000Z'; sequence = 0;
  });
  afterEach(() => {
    for (const database of connections) database.close();
    connections.clear();
    // Delete only this test's newly-created exact directory, never a broad temp root.
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) !== path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('pps-lf010-')) throw new Error('Unsafe test cleanup target');
    fs.rmSync(resolved, { recursive: true, force: true });
  });

  it('reopens clean-install onboarding, then the completed plan and derived progress without network', async () => {
    let database = open();
    let context = await boot(database);
    await context.repositories.workspace.create({ timezone: 'Asia/Almaty', locale: 'ru' });
    const initial = (await context.repositories.workspace.get())!;
    expect(localLaunchDestination(initial)).toBe('onboarding');
    close(database); database = open(); context = await boot(database);
    expect(await context.repositories.workspace.get()).toEqual(initial);
    await savePersonalization(context, { displayName: 'Offline test', goalTitle: 'Study', defaultSessionMinutes: '30', minimumSessionMinutes: '10', planningMode: 'MANUAL', preferredFeedbackStyle: '', timezone: 'Asia/Almaty' }, true);
    const goal = (await context.repositories.planning.listGoals())[0];
    const area = await context.repositories.planning.createArea({ goalId: goal.id, title: 'Reading' });
    const task = await context.repositories.planning.createTask({ areaId: area.id, title: 'Chapter' });
    await context.repositories.tracking.createManualSession({ taskId: task.id, durationMinutes: 30 });
    const before = await context.repositories.backup.snapshot('dark');
    const momentum = await loadMomentumDetail(context);
    close(database); database = open(); context = await boot(database);
    expect(localLaunchDestination((await context.repositories.workspace.get())!)).toBe('today');
    expect(await context.repositories.backup.snapshot('dark')).toEqual(before);
    expect(await loadMomentumDetail(context)).toEqual(momentum);
    await expect(getPlanningModel().generateStructuredJson('test', 'test')).rejects.toMatchObject({ code: 'ai_unavailable' });
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('reopens running and paused sessions without duplicating or counting time while paused', async () => {
    let database = open(); let context = await boot(database);
    const { task } = await seed(context);
    const active = await context.repositories.tracking.startSession({ taskId: task.id });
    close(database); now = '2026-10-13T12:10:00.000Z'; database = open(); context = await boot(database);
    expect((await context.repositories.tracking.getActiveSession())?.id).toBe(active.id);
    const paused = await context.repositories.tracking.pauseSession(active.id);
    expect(paused.focusedSeconds).toBe(600);
    close(database); now = '2026-10-13T15:10:00.000Z'; database = open(); context = await boot(database);
    expect(await context.repositories.tracking.getActiveSession()).toEqual(paused);
    const completed = await context.repositories.tracking.completeSession(active.id);
    expect(completed.durationMinutes).toBe(10);
    expect((await context.repositories.tracking.listSessions()).filter((record) => record.id === active.id)).toHaveLength(1);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('exports/restores into another disk database, reopens equivalent progress, and persists an explicit fresh reset', async () => {
    const sourceDatabase = open('source.db'); const source = await boot(sourceDatabase); await seed(source);
    const backup = await service(source).export('1.0.0', 'dark');
    const expected = await source.repositories.backup.snapshot('dark');
    const momentum = await loadMomentumDetail(source);
    let targetDatabase = open('target.db'); let target = await boot(targetDatabase);
    await target.repositories.workspace.create({ timezone: 'UTC', locale: 'en' });
    await target.repositories.planning.createGoal({ title: 'Existing plan' });
    const before = await target.repositories.backup.snapshot('system');
    await expect(service(target).restore(backup.replace('Finished chapter', 'Damaged payload'), true)).rejects.toMatchObject({ code: 'backup_integrity' });
    expect(await target.repositories.backup.snapshot('system')).toEqual(before);
    const preview = await service(target).preview(backup);
    expect(preview.counts.local_habit_revisions).toBe(1);
    expect(await target.repositories.backup.snapshot('system')).toEqual(before);
    await service(target).restore(backup, true);
    close(targetDatabase); targetDatabase = open('target.db'); target = await boot(targetDatabase);
    expect(await target.repositories.backup.snapshot('dark')).toEqual(expected);
    expect(await loadMomentumDetail(target)).toEqual(momentum);
    expect(await targetDatabase.all('PRAGMA foreign_key_check')).toEqual([]);
    const history = await targetDatabase.all('SELECT * FROM pps_schema_migrations ORDER BY version');
    await service(target).deleteAll(true);
    const fresh = (await target.repositories.workspace.get())!;
    expect(localLaunchDestination(fresh)).toBe('onboarding');
    expect(fresh.id).not.toBe(expected.workspace.record.id);
    close(targetDatabase); targetDatabase = open('target.db'); target = await boot(targetDatabase);
    expect(await target.repositories.workspace.get()).toEqual(fresh);
    expect(await target.repositories.planning.listGoals()).toEqual([]);
    expect(await target.repositories.tracking.listSessions()).toEqual([]);
    expect(await targetDatabase.all('SELECT * FROM pps_schema_migrations ORDER BY version')).toEqual(history);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('rolls back a schema upgrade on disk and retries after reopen without resetting the original workspace', async () => {
    let database = open();
    let context = await bootstrapLocalData(async () => database, { migrations: LOCAL_MIGRATIONS.slice(0, 1), repositoryClock: clock, idFactory });
    await context.repositories.workspace.create({ timezone: 'Asia/Almaty', locale: 'ru', profile: { displayName: 'Keep this' } });
    const original = await context.repositories.workspace.get();
    const broken = [LOCAL_MIGRATIONS[0], { ...LOCAL_MIGRATIONS[1], up: async (transaction: Parameters<(typeof LOCAL_MIGRATIONS)[number]['up']>[0]) => {
      await LOCAL_MIGRATIONS[1].up(transaction); throw new Error('Simulated upgrade failure');
    } }];
    await expect(bootstrapLocalData(async () => database, { migrations: broken })).rejects.toThrow('Simulated upgrade failure');
    expect(await database.first('PRAGMA user_version')).toEqual({ user_version: 1 });
    close(database); database = open(); context = await boot(database);
    expect(context.schemaVersion).toBe(LOCAL_SCHEMA_VERSION);
    expect(await context.repositories.workspace.get()).toEqual(original);
    expect(await context.repositories.planning.listGoals()).toEqual([]);
  });

  it('survives a mid-restore disk write failure after closing and reopening the connection', async () => {
    const source = await boot(open('source.db')); await seed(source);
    let targetDatabase = open('target.db'); let target = await boot(targetDatabase);
    await target.repositories.workspace.create({ timezone: 'UTC', locale: 'en' });
    await target.repositories.planning.createGoal({ title: 'Must survive' });
    const before = await target.repositories.backup.snapshot('system');
    await targetDatabase.exec("CREATE TRIGGER fail_restore BEFORE INSERT ON local_habits BEGIN SELECT RAISE(ABORT, 'Simulated disk write failure'); END;");
    await expect(service(target).restore(await service(source).export('1.0.0', 'dark'), true)).rejects.toThrow('Simulated disk write failure');
    close(targetDatabase); targetDatabase = open('target.db'); target = await boot(targetDatabase);
    expect(await target.repositories.backup.snapshot('system')).toEqual(before);
  });
});
