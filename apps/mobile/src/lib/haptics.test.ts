import * as Haptics from 'expo-haptics';

import { hapticCommit, hapticSelection, hapticSuccess } from './haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

describe('haptics', () => {
  it('fires commit, success and selection feedback', async () => {
    await hapticCommit();
    await hapticSuccess();
    await hapticSelection();

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('never breaks the action when haptics fail', async () => {
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));

    await expect(hapticCommit()).resolves.toBeUndefined();
  });
});
