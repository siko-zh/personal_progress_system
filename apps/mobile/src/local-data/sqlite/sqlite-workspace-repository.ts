import type { AppLocale } from '@/lib/locale-storage';

import type { LocalDatabase, LocalSqlExecutor } from '../database';
import { createLocalId, type LocalClock, type LocalIdFactory, utcNow } from '../id';
import {
  emptyLocalProfile,
  LocalWorkspaceAlreadyExistsError,
  LocalWorkspaceNotFoundError,
  mergeLocalProfile,
  type CreateLocalWorkspace,
  type LocalProfile,
  type LocalWorkspace,
  type LocalWorkspaceRepositoryDependencies,
  type LocalWorkspaceRepository,
  type UpdateLocalWorkspace,
} from '../workspace';

type WorkspaceRow = {
  id: string;
  timezone: string;
  locale: AppLocale;
  onboarding_completed_at: string | null;
  workspace_created_at: string;
  workspace_updated_at: string;
  display_name: string | null;
  planning_mode: string | null;
  preferred_feedback_style: string | null;
  default_session_minutes: number | null;
  minimum_session_minutes: number | null;
  profile_created_at: string;
  profile_updated_at: string;
};

const SELECT_WORKSPACE = `
  SELECT
    workspace.id,
    workspace.timezone,
    workspace.locale,
    workspace.onboarding_completed_at,
    workspace.created_at AS workspace_created_at,
    workspace.updated_at AS workspace_updated_at,
    profile.display_name,
    profile.planning_mode,
    profile.preferred_feedback_style,
    profile.default_session_minutes,
    profile.minimum_session_minutes,
    profile.created_at AS profile_created_at,
    profile.updated_at AS profile_updated_at
  FROM local_workspace workspace
  JOIN local_profile profile ON profile.workspace_id = workspace.id
  WHERE workspace.singleton_key = 1
`;

function fromRow(row: WorkspaceRow): LocalWorkspace {
  return {
    id: row.id,
    timezone: row.timezone,
    locale: row.locale,
    onboardingCompletedAt: row.onboarding_completed_at,
    createdAt: row.workspace_created_at,
    updatedAt: row.workspace_updated_at,
    profile: {
      displayName: row.display_name,
      planningMode: row.planning_mode,
      preferredFeedbackStyle: row.preferred_feedback_style,
      defaultSessionMinutes: row.default_session_minutes,
      minimumSessionMinutes: row.minimum_session_minutes,
      createdAt: row.profile_created_at,
      updatedAt: row.profile_updated_at,
    },
  };
}

async function selectWorkspace(database: LocalSqlExecutor): Promise<LocalWorkspace | null> {
  const row = await database.first<WorkspaceRow>(SELECT_WORKSPACE);
  return row ? fromRow(row) : null;
}

async function insertProfile(
  database: LocalSqlExecutor,
  workspaceId: string,
  profile: LocalProfile,
): Promise<void> {
  await database.run(
    `INSERT INTO local_profile (
      workspace_id,
      display_name,
      planning_mode,
      preferred_feedback_style,
      default_session_minutes,
      minimum_session_minutes,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      workspaceId,
      profile.displayName,
      profile.planningMode,
      profile.preferredFeedbackStyle,
      profile.defaultSessionMinutes,
      profile.minimumSessionMinutes,
      profile.createdAt,
      profile.updatedAt,
    ],
  );
}

export class SqliteLocalWorkspaceRepository implements LocalWorkspaceRepository {
  private readonly idFactory: LocalIdFactory;
  private readonly clock: LocalClock;

  constructor(
    private readonly database: LocalDatabase,
    dependencies: LocalWorkspaceRepositoryDependencies = {},
  ) {
    this.idFactory = dependencies.idFactory ?? createLocalId;
    this.clock = dependencies.clock ?? utcNow;
  }

  async get(): Promise<LocalWorkspace | null> {
    return selectWorkspace(this.database);
  }

  async create(input: CreateLocalWorkspace): Promise<LocalWorkspace> {
    if (await this.get()) {
      throw new LocalWorkspaceAlreadyExistsError();
    }

    const id = this.idFactory();
    const now = this.clock();
    const profile = mergeLocalProfile(emptyLocalProfile(now), input.profile, now);

    await this.database.transaction(async (transaction) => {
      await transaction.run(
        `INSERT INTO local_workspace (
          singleton_key,
          id,
          timezone,
          locale,
          onboarding_completed_at,
          created_at,
          updated_at
        ) VALUES (1, ?, ?, ?, NULL, ?, ?)`,
        [id, input.timezone, input.locale, now, now],
      );
      await insertProfile(transaction, id, profile);
    });

    const created = await this.get();
    if (!created) throw new LocalWorkspaceNotFoundError();
    return created;
  }

  async update(input: UpdateLocalWorkspace): Promise<LocalWorkspace> {
    const current = await this.get();
    if (!current) throw new LocalWorkspaceNotFoundError();

    const now = this.clock();
    const profile = mergeLocalProfile(current.profile, input.profile, now);

    await this.database.transaction(async (transaction) => {
      await transaction.run(
        `UPDATE local_workspace
         SET timezone = ?, locale = ?, updated_at = ?
         WHERE singleton_key = 1`,
        [input.timezone ?? current.timezone, input.locale ?? current.locale, now],
      );
      await transaction.run(
        `UPDATE local_profile
         SET display_name = ?,
             planning_mode = ?,
             preferred_feedback_style = ?,
             default_session_minutes = ?,
             minimum_session_minutes = ?,
             updated_at = ?
         WHERE workspace_id = ?`,
        [
          profile.displayName,
          profile.planningMode,
          profile.preferredFeedbackStyle,
          profile.defaultSessionMinutes,
          profile.minimumSessionMinutes,
          now,
          current.id,
        ],
      );
    });

    const updated = await this.get();
    if (!updated) throw new LocalWorkspaceNotFoundError();
    return updated;
  }

  async completeOnboarding(): Promise<LocalWorkspace> {
    if (!(await this.get())) throw new LocalWorkspaceNotFoundError();

    const now = this.clock();
    await this.database.run(
      `UPDATE local_workspace
       SET onboarding_completed_at = ?, updated_at = ?
       WHERE singleton_key = 1`,
      [now, now],
    );

    const updated = await this.get();
    if (!updated) throw new LocalWorkspaceNotFoundError();
    return updated;
  }
}
