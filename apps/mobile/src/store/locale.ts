import { create } from 'zustand';

import {
  detectDeviceLocale,
  loadAppLocale,
  saveAppLocale,
  type AppLocale,
} from '@/lib/locale-storage';

type LocaleState = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => Promise<void>;
  restore: () => Promise<void>;
};

export const useLocaleStore = create<LocaleState>()((set) => ({
  locale: detectDeviceLocale(),

  setLocale: async (locale) => {
    await saveAppLocale(locale);
    set({ locale });
  },

  restore: async () => {
    set({ locale: await loadAppLocale() });
  },
}));

export function localeTag(locale: AppLocale): string {
  return locale === 'ru' ? 'ru-RU' : 'en-US';
}
