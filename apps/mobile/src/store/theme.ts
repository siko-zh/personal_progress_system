import { create } from 'zustand';

import { useColorScheme as useDeviceColorScheme } from '@/hooks/use-color-scheme';
import { loadThemeMode, saveThemeMode, type ThemeMode } from '@/lib/theme-storage';

type ThemeState = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
  restore: () => Promise<void>;
};

export const useThemeStore = create<ThemeState>()((set) => ({
  mode: 'system',

  setMode: async (mode) => {
    await saveThemeMode(mode);
    set({ mode });
  },

  restore: async () => {
    set({ mode: await loadThemeMode() });
  },
}));

export function useResolvedScheme(): 'light' | 'dark' {
  const mode = useThemeStore((state) => state.mode);
  const device = useDeviceColorScheme();
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return device === 'dark' ? 'dark' : 'light';
}
