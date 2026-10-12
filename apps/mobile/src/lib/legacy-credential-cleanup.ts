import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Retired credentials are deleted, never read, refreshed, exported or used as identity. */
export async function removeLegacyCredentials(): Promise<void> {
  for (const key of ['pps.accessToken', 'pps.refreshToken']) {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      } else {
        await SecureStore.deleteItemAsync(key);
      }
    } catch {
      // An unavailable OS store must not block local data. Retry on the next launch.
    }
  }
}
