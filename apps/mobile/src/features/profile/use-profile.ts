import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/api/client';
import type { ProfileDto } from './types';

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => apiGet<ProfileDto>('/profile'),
  });
}
