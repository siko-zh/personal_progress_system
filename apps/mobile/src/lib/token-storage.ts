import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
};

const ACCESS_KEY = 'pps.accessToken';
const REFRESH_KEY = 'pps.refreshToken';

function isWeb(): boolean {
  return Platform.OS === 'web';
}

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
}

async function getItem(key: string): Promise<string | null> {
  if (isWeb()) {
    if (!storageAvailable()) return null;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb()) {
    if (!storageAvailable()) return;
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private mode or unavailable storage: session-only fallback.
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (isWeb()) {
    if (!storageAvailable()) return;
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore cleanup failures.
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  await setItem(ACCESS_KEY, tokens.accessToken);
  await setItem(REFRESH_KEY, tokens.refreshToken);
}

export async function loadTokens(): Promise<StoredTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    getItem(ACCESS_KEY),
    getItem(REFRESH_KEY),
  ]);
  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken };
}

export async function deleteTokens(): Promise<void> {
  await Promise.all([deleteItem(ACCESS_KEY), deleteItem(REFRESH_KEY)]);
}
