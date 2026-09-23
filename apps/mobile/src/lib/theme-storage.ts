import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_KEY = 'pps.themeMode';

function isWeb(): boolean {
  return Platform.OS === 'web';
}

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
}

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export async function loadThemeMode(): Promise<ThemeMode> {
  try {
    const raw = isWeb()
      ? storageAvailable()
        ? localStorage.getItem(THEME_KEY)
        : null
      : await SecureStore.getItemAsync(THEME_KEY);
    return isThemeMode(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  try {
    if (isWeb()) {
      if (storageAvailable()) localStorage.setItem(THEME_KEY, mode);
      return;
    }
    await SecureStore.setItemAsync(THEME_KEY, mode);
  } catch {
    // Private mode or unavailable storage: session-only fallback.
  }
}
