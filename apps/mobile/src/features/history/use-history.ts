import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, withLocalData } from '@/local-data/access';
import { getDeviceLocalData } from '@/local-data/native';
import { requireWorkspace } from '@/local-data/progress/evidence';
import { localDateOf } from '@/local-data/time';
import type { EditLocalSession } from '@/local-data/tracking';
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

export type SessionEditDto = { session: WorkSessionListItemDto | null; localDate: string | null; today: string };

/** A finished session with its local day, for correcting it. */
export function useSessionEdit(id: string) {
  return useQuery({
    queryKey: ['sessions', 'edit', id],
    queryFn: (): Promise<SessionEditDto> =>
      withLocalData(async (context) => {
        const { timezone } = await requireWorkspace(context);
        const session = await context.repositories.tracking.getSession(id);
        return {
          session,
          localDate: session ? localDateOf(session.startedAt, timezone) : null,
          today: localDateOf(context.clock(), timezone),
        };
      }),
  });
}

export function useEditSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: EditLocalSession }) =>
      withLocalData((context) => context.repositories.tracking.editSession(id, input)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}

export function useDeleteSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => withLocalData((context) => context.repositories.tracking.deleteSession(id)),
    onSuccess: () => invalidateLocalQueries(queryClient),
  });
}
