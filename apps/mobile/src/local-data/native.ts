import { bootstrapLocalData, type LocalDataContext } from './bootstrap';
import { openExpoLocalDatabase } from './sqlite/expo-database';
import { loadAppLocale } from '@/lib/locale-storage';
import { removeLegacyCredentials } from '@/lib/legacy-credential-cleanup';

let localDataPromise: Promise<LocalDataContext> | null = null;

function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

async function openDeviceLocalData(): Promise<LocalDataContext> {
  await removeLegacyCredentials();
  const context = await bootstrapLocalData(openExpoLocalDatabase);
  if (!(await context.repositories.workspace.get())) {
    await context.repositories.workspace.create({
      locale: await loadAppLocale(),
      timezone: deviceTimezone(),
    });
  }
  return context;
}

export function getDeviceLocalData(): Promise<LocalDataContext> {
  localDataPromise ??= openDeviceLocalData().catch((error: unknown) => {
    localDataPromise = null;
    throw error;
  });
  return localDataPromise;
}
