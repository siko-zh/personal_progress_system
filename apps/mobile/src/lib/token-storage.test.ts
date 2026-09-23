import { Platform } from 'react-native';

import { deleteTokens, loadTokens, saveTokens } from './token-storage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => {
    throw new Error('SecureStore is not available on web');
  }),
  setItemAsync: jest.fn(() => {
    throw new Error('SecureStore is not available on web');
  }),
  deleteItemAsync: jest.fn(() => {
    throw new Error('SecureStore is not available on web');
  }),
}));

function stubLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => store.clear(),
    },
    writable: true,
    configurable: true,
  });
  return store;
}

describe('token storage on web', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web');
    stubLocalStorage();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('persists tokens without SecureStore', async () => {
    await saveTokens({ accessToken: 'a', refreshToken: 'r' });

    expect(localStorage.getItem('pps.accessToken')).toBe('a');
    await expect(loadTokens()).resolves.toEqual({ accessToken: 'a', refreshToken: 'r' });

    await deleteTokens();

    expect(localStorage.getItem('pps.accessToken')).toBeNull();
    await expect(loadTokens()).resolves.toBeNull();
  });

  it('returns null when storage is unavailable', async () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    await expect(loadTokens()).resolves.toBeNull();
  });
});
