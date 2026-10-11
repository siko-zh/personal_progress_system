import { useQuery } from '@tanstack/react-query';

import { getDeviceLocalData } from '@/local-data/native';
import type { WorkSessionListItemDto } from './types';

export function useSessions(limit = 50) {
  return useQuery({
    queryKey: ['sessions', limit],
    queryFn: async (): Promise<WorkSessionListItemDto[]> => {
      const { repositories } = await getDeviceLocalData();
      return repositories.tracking.listSessions(limit);
    },
  });
}
