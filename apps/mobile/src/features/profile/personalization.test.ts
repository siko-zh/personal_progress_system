import { createTestLocalData } from '@/local-data/testing/test-local-data';
import { localLaunchDestination, personalizationDefaults, savePersonalization } from './personalization';

describe('accountless personalization', () => {
  it('routes first launch to questions and returning users to Today without network', async () => {
    const data = await createTestLocalData({ onboarded: false });
    const before = (await data.repositories.workspace.get())!;
    expect(localLaunchDestination(before)).toBe('onboarding');
    const saved = await savePersonalization(data, personalizationDefaults(before), true);
    expect(localLaunchDestination(saved!)).toBe('today');
    expect(saved?.id).toBe(before.id);
    expect(saved?.profile.displayName).toBeNull();
    expect(saved?.profile.planningMode).toBeNull();
    expect(await data.repositories.planning.listGoals()).toEqual([]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('saves explicit answers, seeds one goal and supports later editing', async () => {
    const data = await createTestLocalData({ onboarded: false });
    const values = { ...personalizationDefaults((await data.repositories.workspace.get())!), displayName: 'Serik', goalTitle: 'Learn Java', defaultSessionMinutes: '45', minimumSessionMinutes: '10', planningMode: 'ASSISTED' as const, timezone: 'Asia/Almaty' };
    const saved = await savePersonalization(data, values, true);
    expect(saved).toMatchObject({ timezone: 'Asia/Almaty', profile: { displayName: 'Serik', defaultSessionMinutes: 45, minimumSessionMinutes: 10 } });
    await savePersonalization(data, values, true);
    expect((await data.repositories.planning.listGoals()).map((goal) => goal.title)).toEqual(['Learn Java']);
    await savePersonalization(data, { ...values, displayName: '', defaultSessionMinutes: '', minimumSessionMinutes: '', planningMode: '' }, false);
    expect((await data.repositories.workspace.get())?.profile).toMatchObject({ displayName: null, defaultSessionMinutes: null, planningMode: null });
    expect(await data.repositories.planning.listGoals()).toHaveLength(1);
  });

  it('validates before any write and allows retry after a failure without duplicate goals', async () => {
    const data = await createTestLocalData({ onboarded: false });
    const before = (await data.repositories.workspace.get())!;
    const defaults = personalizationDefaults(before);
    for (const patch of [{ timezone: 'Mars/Test' }, { defaultSessionMinutes: '0' }, { minimumSessionMinutes: '1.5' }, { defaultSessionMinutes: '5', minimumSessionMinutes: '10' }]) {
      await expect(savePersonalization(data, { ...defaults, ...patch }, true)).rejects.toThrow();
      expect(await data.repositories.workspace.get()).toEqual(before);
    }
    const complete = jest.spyOn(data.repositories.workspace, 'completeOnboarding').mockRejectedValueOnce(new Error('Disk error'));
    const values = { ...defaults, goalTitle: 'A direction' };
    await expect(savePersonalization(data, values, true)).rejects.toThrow('Disk error');
    expect(localLaunchDestination((await data.repositories.workspace.get())!)).toBe('onboarding');
    complete.mockRestore();
    await savePersonalization(data, values, true);
    expect(await data.repositories.planning.listGoals()).toHaveLength(1);
  });
});
