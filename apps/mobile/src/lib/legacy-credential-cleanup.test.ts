import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { removeLegacyCredentials } from './legacy-credential-cleanup';

jest.mock('expo-secure-store', () => ({ deleteItemAsync: jest.fn(async () => undefined), getItemAsync: jest.fn(), setItemAsync: jest.fn() }));

describe('legacy credential retirement', () => {
  afterEach(() => { jest.restoreAllMocks(); delete (globalThis as { localStorage?: unknown }).localStorage; });
  beforeEach(() => { jest.clearAllMocks(); });
  it('deletes only the two retired native keys, never reads or saves credentials', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await removeLegacyCredentials();
    expect(SecureStore.deleteItemAsync).toHaveBeenNthCalledWith(1, 'pps.accessToken');
    expect(SecureStore.deleteItemAsync).toHaveBeenNthCalledWith(2, 'pps.refreshToken');
    expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });
  it('continues cleaning up when the OS store is unavailable, without blocking local launch', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('Unavailable'));
    await expect(removeLegacyCredentials()).resolves.toBeUndefined();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(2);
  });
  it('removes only old browser tokens and preserves appearance/language and unrelated storage', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const storage = new Map([['pps.accessToken', 'old'], ['pps.refreshToken', 'old'], ['pps.themeMode', 'dark'], ['pps.locale', 'ru'], ['other', 'value']]);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { removeItem: (key: string) => storage.delete(key) } });
    await removeLegacyCredentials();
    await removeLegacyCredentials();
    expect([...storage.keys()]).toEqual(['pps.themeMode', 'pps.locale', 'other']);
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });
  it('tolerates a web runtime without browser storage', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    delete (globalThis as { localStorage?: unknown }).localStorage;
    await expect(removeLegacyCredentials()).resolves.toBeUndefined();
  });
});
