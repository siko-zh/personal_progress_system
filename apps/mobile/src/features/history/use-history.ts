import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/api/client';
import type { WorkSessionListItemDto } from './types';

export function useSessions(limit = 50) {
  return useQuery({
    queryKey: ['sessions', limit],
    queryFn: () => apiGet<WorkSessionListItemDto[]>(`/work-sessions?limit=${limit}`),
  });
}
