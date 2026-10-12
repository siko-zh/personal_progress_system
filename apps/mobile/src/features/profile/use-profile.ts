import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateLocalQueries, withLocalData } from '@/local-data/access';
import { LocalWorkspaceNotFoundError, type UpdateLocalWorkspace } from '@/local-data/workspace';
import { useLocaleStore } from '@/store/locale';
import { savePersonalization, type PersonalizationForm } from './personalization';

export function useWorkspace() {
  return useQuery({
    queryKey: ['workspace'],
    queryFn: () => withLocalData(async ({ repositories }) => {
      const workspace = await repositories.workspace.get();
      if (!workspace) throw new LocalWorkspaceNotFoundError();
      return workspace;
    }),
    retry: false,
  });
}

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => withLocalData(async ({ repositories }) => {
      const workspace = await repositories.workspace.get();
      if (!workspace) throw new LocalWorkspaceNotFoundError();
      return workspace.profile;
    }),
  });
}

export function useUpdateWorkspace() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateLocalWorkspace) => withLocalData(async ({ repositories }) => {
      const workspace = await repositories.workspace.update(input);
      useLocaleStore.setState({ locale: workspace.locale });
      return workspace;
    }),
    onSuccess: () => invalidateLocalQueries(client),
  });
}

export function usePersonalization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ values, complete, skip = false }: { values?: PersonalizationForm; complete: boolean; skip?: boolean }) =>
      withLocalData(async (context) => {
        if (skip) return context.repositories.workspace.completeOnboarding();
        if (!values) throw new Error('Personalization answers missing');
        return savePersonalization(context, values, complete);
      }),
    onSuccess: () => invalidateLocalQueries(client),
  });
}
