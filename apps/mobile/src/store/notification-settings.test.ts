import * as SecureStore from 'expo-secure-store';

import { DEFAULT_NOTIFICATION_SETTINGS, useNotificationSettingsStore } from './notification-settings';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(async () => {}) }));

async function restored(raw: string | null) {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(raw);
  useNotificationSettingsStore.setState({ settings: DEFAULT_NOTIFICATION_SETTINGS, restored: false });
  await useNotificationSettingsStore.getState().restore();
  return useNotificationSettingsStore.getState().settings;
}

describe('notification settings', () => {
  it('starts switched off and survives garbage in secure storage', async () => {
    for (const raw of [null, 'not json', '5', '"text"', 'null', '{}']) {
      expect(await restored(raw)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    }
  });

  it('replaces only the invalid fields', async () => {
    const raw = JSON.stringify({ planStart: true, focusEnd: 'yes', eveningTime: '25:00', quietStart: '23:00', dailyLimit: 21 });
    expect(await restored(raw)).toEqual({ ...DEFAULT_NOTIFICATION_SETTINGS, planStart: true, quietStart: '23:00' });
  });

  it('keeps a valid switch-on time only', async () => {
    const since = '2026-10-15T12:00:00.000Z';
    expect((await restored(JSON.stringify({ planStartSince: since }))).planStartSince).toBe(since);
    expect((await restored(JSON.stringify({ planStartSince: 'noon' }))).planStartSince).toBeNull();
  });

  it('puts the previous value back when writing fails', async () => {
    await restored(null);
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('full'));
    const next = { ...DEFAULT_NOTIFICATION_SETTINGS, planStart: true };
    await expect(useNotificationSettingsStore.getState().save(next)).rejects.toThrow('full');
    expect(useNotificationSettingsStore.getState().settings).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });

  it('retries after a storage failure instead of keeping the defaults', async () => {
    useNotificationSettingsStore.setState({ restored: false });
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('locked'));
    await expect(useNotificationSettingsStore.getState().restore()).rejects.toThrow('locked');
    expect(useNotificationSettingsStore.getState().restored).toBe(false);
  });
});
