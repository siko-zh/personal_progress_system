import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

/**
 * The owner's own AI provider key (decision 2026-10-16, personal app): typed
 * in on the phone and kept in the device keystore — never in the code, the
 * repository, the build or a backup. The web build keeps it for the session only.
 */
export type AiSettings = {
  apiKey: string;
  /** OpenAI-compatible base URL, e.g. https://api.xiaomimimo.com/v1 */
  baseUrl: string;
  model: string;
};

export const DEFAULT_AI_BASE_URL = 'https://api.xiaomimimo.com/v1';
export const DEFAULT_AI_MODEL = 'mimo-v2.6-pro';

const STORAGE_KEY = 'pps.aiSettings';

async function loadSettings(): Promise<AiSettings | null> {
  if (Platform.OS === 'web') return null;
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<AiSettings>) : null;
    return parsed?.apiKey
      ? {
          apiKey: parsed.apiKey,
          baseUrl: parsed.baseUrl || DEFAULT_AI_BASE_URL,
          model: parsed.model || DEFAULT_AI_MODEL,
        }
      : null;
  } catch {
    return null;
  }
}

type AiSettingsState = {
  settings: AiSettings | null;
  restore: () => Promise<void>;
  save: (settings: AiSettings) => Promise<void>;
  clear: () => Promise<void>;
};

export const useAiSettingsStore = create<AiSettingsState>()((set) => ({
  settings: null,

  restore: async () => {
    set({ settings: await loadSettings() });
  },

  save: async (settings) => {
    if (Platform.OS !== 'web') await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(settings));
    set({ settings });
  },

  clear: async () => {
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(STORAGE_KEY);
    set({ settings: null });
  },
}));
