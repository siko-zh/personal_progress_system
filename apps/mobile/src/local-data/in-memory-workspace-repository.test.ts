import { InMemoryLocalWorkspaceRepository } from './in-memory-workspace-repository';
import {
  LocalWorkspaceAlreadyExistsError,
  LocalWorkspaceNotFoundError,
} from './workspace';

describe('InMemoryLocalWorkspaceRepository', () => {
  it('creates, edits and completes one deterministic local workspace', async () => {
    const timestamps = [
      '2026-10-11T10:00:00.000Z',
      '2026-10-11T11:00:00.000Z',
      '2026-10-11T12:00:00.000Z',
    ];
    const repository = new InMemoryLocalWorkspaceRepository({
      idFactory: () => 'workspace-id',
      clock: () => timestamps.shift() ?? '2026-10-11T12:00:00.000Z',
    });

    const created = await repository.create({
      locale: 'ru',
      timezone: 'Asia/Almaty',
      profile: { displayName: 'Sikich', defaultSessionMinutes: 50 },
    });
    expect(created).toMatchObject({
      id: 'workspace-id',
      locale: 'ru',
      timezone: 'Asia/Almaty',
      onboardingCompletedAt: null,
      profile: { displayName: 'Sikich', defaultSessionMinutes: 50 },
    });

    const updated = await repository.update({
      locale: 'en',
      profile: { displayName: null, minimumSessionMinutes: 15 },
    });
    expect(updated).toMatchObject({
      locale: 'en',
      profile: { displayName: null, defaultSessionMinutes: 50, minimumSessionMinutes: 15 },
    });

    const completed = await repository.completeOnboarding();
    expect(completed.onboardingCompletedAt).toBe('2026-10-11T12:00:00.000Z');
  });

  it('protects the single-workspace invariant and returns defensive copies', async () => {
    const repository = new InMemoryLocalWorkspaceRepository({
      idFactory: () => 'workspace-id',
      clock: () => '2026-10-11T10:00:00.000Z',
    });
    const created = await repository.create({ locale: 'en', timezone: 'UTC' });
    created.profile.displayName = 'mutated outside repository';

    expect((await repository.get())?.profile.displayName).toBeNull();
    await expect(
      repository.create({ locale: 'en', timezone: 'UTC' }),
    ).rejects.toBeInstanceOf(LocalWorkspaceAlreadyExistsError);
  });

  it('requires a workspace before update or onboarding completion', async () => {
    const repository = new InMemoryLocalWorkspaceRepository();

    await expect(repository.update({ locale: 'ru' })).rejects.toBeInstanceOf(
      LocalWorkspaceNotFoundError,
    );
    await expect(repository.completeOnboarding()).rejects.toBeInstanceOf(
      LocalWorkspaceNotFoundError,
    );
  });
});
