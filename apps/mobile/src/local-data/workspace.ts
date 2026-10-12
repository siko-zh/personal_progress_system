import type { AppLocale } from '@/lib/locale-storage';

import type { LocalClock, LocalIdFactory } from './id';
import type { LocalPlanningRepository } from './planning';
import type { LocalTrackingRepository } from './tracking';
import type { LocalBackupRepository } from './backup/repository';

export type LocalProfile = {
  displayName: string | null;
  planningMode: string | null;
  preferredFeedbackStyle: string | null;
  defaultSessionMinutes: number | null;
  minimumSessionMinutes: number | null;
  createdAt: string;
  updatedAt: string;
};

export type LocalWorkspace = {
  id: string;
  timezone: string;
  locale: AppLocale;
  onboardingCompletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  profile: LocalProfile;
};

export type LocalProfileDraft = Partial<
  Pick<
    LocalProfile,
    | 'displayName'
    | 'planningMode'
    | 'preferredFeedbackStyle'
    | 'defaultSessionMinutes'
    | 'minimumSessionMinutes'
  >
>;

export type CreateLocalWorkspace = {
  timezone: string;
  locale: AppLocale;
  profile?: LocalProfileDraft;
};

export type UpdateLocalWorkspace = {
  timezone?: string;
  locale?: AppLocale;
  profile?: LocalProfileDraft;
};

export interface LocalWorkspaceRepository {
  get(): Promise<LocalWorkspace | null>;
  create(input: CreateLocalWorkspace): Promise<LocalWorkspace>;
  update(input: UpdateLocalWorkspace): Promise<LocalWorkspace>;
  completeOnboarding(): Promise<LocalWorkspace>;
}

export type LocalDataRepositories = {
  workspace: LocalWorkspaceRepository;
  planning: LocalPlanningRepository;
  tracking: LocalTrackingRepository;
  backup: LocalBackupRepository;
};

export type LocalWorkspaceRepositoryDependencies = {
  idFactory?: LocalIdFactory;
  clock?: LocalClock;
};

export class LocalWorkspaceAlreadyExistsError extends Error {
  constructor() {
    super('A local workspace already exists.');
    this.name = 'LocalWorkspaceAlreadyExistsError';
  }
}

export class LocalWorkspaceNotFoundError extends Error {
  constructor() {
    super('The local workspace does not exist.');
    this.name = 'LocalWorkspaceNotFoundError';
  }
}

export function emptyLocalProfile(now: string): LocalProfile {
  return {
    displayName: null,
    planningMode: null,
    preferredFeedbackStyle: null,
    defaultSessionMinutes: null,
    minimumSessionMinutes: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function mergeLocalProfile(
  current: LocalProfile,
  patch: LocalProfileDraft | undefined,
  now: string,
): LocalProfile {
  const merged = { ...current, updatedAt: now };
  if (!patch) return merged;

  if (patch.displayName !== undefined) merged.displayName = patch.displayName;
  if (patch.planningMode !== undefined) merged.planningMode = patch.planningMode;
  if (patch.preferredFeedbackStyle !== undefined) {
    merged.preferredFeedbackStyle = patch.preferredFeedbackStyle;
  }
  if (patch.defaultSessionMinutes !== undefined) {
    merged.defaultSessionMinutes = patch.defaultSessionMinutes;
  }
  if (patch.minimumSessionMinutes !== undefined) {
    merged.minimumSessionMinutes = patch.minimumSessionMinutes;
  }
  return merged;
}
