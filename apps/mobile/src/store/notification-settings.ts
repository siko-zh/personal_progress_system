import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { TIME_PATTERN } from '@/components/ui/time-field';

/**
 * Which local notifications this phone shows (spec §23.1). Device settings:
 * not part of the backup. The web build keeps them for the session only.
 */
export type NotificationSettings = {
  planStart: boolean;
  /** When «action start» was switched on: earlier starts were never announced. */
  planStartSince: string | null;
  focusEnd: boolean;
  eveningHabits: boolean;
  eveningTime: string;
  quietStart: string;
  quietEnd: string;
  dailyLimit: number;
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  planStart: false,
  planStartSince: null,
  focusEnd: false,
  eveningHabits: false,
  eveningTime: '20:00',
  quietStart: '22:00',
  quietEnd: '08:00',
  dailyLimit: 5,
};

export const MAX_DAILY_LIMIT = 20;

const STORAGE_KEY = 'pps.notificationSettings';

/** Every field that does not read back as valid falls back to its default. */
function parseSettings(raw: string | null): NotificationSettings {
  let stored: Partial<Record<keyof NotificationSettings, unknown>> = {};
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (parsed && typeof parsed === 'object') stored = parsed;
  } catch {
    // Not JSON: defaults.
  }
  const defaults = DEFAULT_NOTIFICATION_SETTINGS;
  const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
  const time = (value: unknown, fallback: string) =>
    typeof value === 'string' && TIME_PATTERN.test(value) ? value : fallback;
  const limit = stored.dailyLimit;
  return {
    planStart: flag(stored.planStart, defaults.planStart),
    planStartSince:
      typeof stored.planStartSince === 'string' && Number.isFinite(Date.parse(stored.planStartSince))
        ? stored.planStartSince
        : null,
    focusEnd: flag(stored.focusEnd, defaults.focusEnd),
    eveningHabits: flag(stored.eveningHabits, defaults.eveningHabits),
    eveningTime: time(stored.eveningTime, defaults.eveningTime),
    quietStart: time(stored.quietStart, defaults.quietStart),
    quietEnd: time(stored.quietEnd, defaults.quietEnd),
    dailyLimit:
      typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 && limit <= MAX_DAILY_LIMIT
        ? limit
        : defaults.dailyLimit,
  };
}

type NotificationSettingsState = {
  settings: NotificationSettings;
  restored: boolean;
  /** Reads once; throws when the secure storage cannot be read. */
  restore: () => Promise<void>;
  save: (settings: NotificationSettings) => Promise<void>;
};

export const useNotificationSettingsStore = create<NotificationSettingsState>()((set, get) => ({
  settings: DEFAULT_NOTIFICATION_SETTINGS,
  restored: false,

  restore: async () => {
    if (get().restored || Platform.OS === 'web') return;
    const settings = parseSettings(await SecureStore.getItemAsync(STORAGE_KEY));
    // A save made while reading is newer than what was read.
    if (!get().restored) set({ settings, restored: true });
  },

  save: async (settings) => {
    const previous = get().settings;
    // Set before writing, so that two quick changes do not lose one another.
    set({ settings, restored: true });
    if (Platform.OS === 'web') return;
    try {
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      if (get().settings === settings) set({ settings: previous });
      throw error;
    }
  },
}));
