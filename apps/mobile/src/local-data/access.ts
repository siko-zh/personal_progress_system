import type { QueryClient } from '@tanstack/react-query';

import { syncNotifications } from '@/notifications';
import { refreshWidgets } from '@/widgets';
import type { LocalDataContext } from './bootstrap';
import { getDeviceLocalData } from './native';
import type { LocalDataRepositories } from './workspace';

/** Runs a read model or command against the device-local database. */
export async function withLocalData<T>(
  task: (context: LocalDataContext) => Promise<T>,
): Promise<T> {
  return task(await getDeviceLocalData());
}

export async function localRepositories(): Promise<LocalDataRepositories> {
  return (await getDeviceLocalData()).repositories;
}

/**
 * Every screen is a projection of the same local database, so a write makes
 * all cached projections stale; only mounted queries refetch immediately.
 * The home-screen widget and the scheduled notifications are projections too
 * and catch up in the background.
 */
export function invalidateLocalQueries(queryClient: QueryClient): Promise<void> {
  void refreshWidgets();
  void syncNotifications();
  return queryClient.invalidateQueries();
}
