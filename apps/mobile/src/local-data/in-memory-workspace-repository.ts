import { createLocalId, type LocalClock, type LocalIdFactory, utcNow } from './id';
import {
  emptyLocalProfile,
  LocalWorkspaceAlreadyExistsError,
  LocalWorkspaceNotFoundError,
  mergeLocalProfile,
  type CreateLocalWorkspace,
  type LocalWorkspace,
  type LocalWorkspaceRepositoryDependencies,
  type LocalWorkspaceRepository,
  type UpdateLocalWorkspace,
} from './workspace';

function clone(workspace: LocalWorkspace): LocalWorkspace {
  return { ...workspace, profile: { ...workspace.profile } };
}

export class InMemoryLocalWorkspaceRepository implements LocalWorkspaceRepository {
  private workspace: LocalWorkspace | null = null;
  private readonly idFactory: LocalIdFactory;
  private readonly clock: LocalClock;

  constructor(dependencies: LocalWorkspaceRepositoryDependencies = {}) {
    this.idFactory = dependencies.idFactory ?? createLocalId;
    this.clock = dependencies.clock ?? utcNow;
  }

  async get(): Promise<LocalWorkspace | null> {
    return this.workspace ? clone(this.workspace) : null;
  }

  async create(input: CreateLocalWorkspace): Promise<LocalWorkspace> {
    if (this.workspace) {
      throw new LocalWorkspaceAlreadyExistsError();
    }

    const now = this.clock();
    this.workspace = {
      id: this.idFactory(),
      timezone: input.timezone,
      locale: input.locale,
      onboardingCompletedAt: null,
      createdAt: now,
      updatedAt: now,
      profile: mergeLocalProfile(emptyLocalProfile(now), input.profile, now),
    };

    return clone(this.workspace);
  }

  async update(input: UpdateLocalWorkspace): Promise<LocalWorkspace> {
    if (!this.workspace) {
      throw new LocalWorkspaceNotFoundError();
    }

    const now = this.clock();
    this.workspace = {
      ...this.workspace,
      timezone: input.timezone ?? this.workspace.timezone,
      locale: input.locale ?? this.workspace.locale,
      updatedAt: now,
      profile: mergeLocalProfile(this.workspace.profile, input.profile, now),
    };

    return clone(this.workspace);
  }

  async completeOnboarding(): Promise<LocalWorkspace> {
    if (!this.workspace) {
      throw new LocalWorkspaceNotFoundError();
    }

    const now = this.clock();
    this.workspace = {
      ...this.workspace,
      onboardingCompletedAt: now,
      updatedAt: now,
    };

    return clone(this.workspace);
  }
}
