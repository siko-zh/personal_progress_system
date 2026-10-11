import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type AppLocale = 'en' | 'ru';

const LOCALE_KEY = 'pps.locale';

function isWeb(): boolean {
  return Platform.OS === 'web';
}

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
}

function isAppLocale(value: string | null): value is AppLocale {
  return value === 'en' || value === 'ru';
}

export function detectDeviceLocale(): AppLocale {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('ru') ? 'ru' : 'en';
  } catch {
    return 'en';
  }
}

export async function loadAppLocale(): Promise<AppLocale> {
  try {
    const raw = isWeb()
      ? storageAvailable()
        ? localStorage.getItem(LOCALE_KEY)
        : null
      : await SecureStore.getItemAsync(LOCALE_KEY);
    return isAppLocale(raw) ? raw : detectDeviceLocale();
  } catch {
    return detectDeviceLocale();
  }
}

export async function saveAppLocale(locale: AppLocale): Promise<void> {
  try {
    if (isWeb()) {
      if (storageAvailable()) localStorage.setItem(LOCALE_KEY, locale);
      return;
    }
    await SecureStore.setItemAsync(LOCALE_KEY, locale);
  } catch {
    // Private mode or unavailable storage: session-only fallback.
  }
}
