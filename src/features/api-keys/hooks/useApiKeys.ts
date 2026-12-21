import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiKeysApi } from '@/features/api-keys/api/api-keys.api';
import type { ApiKey, ApiKeyCreate, ApiKeyUpdate } from '@/features/api-keys/types/api-key.types';
import { upsertApiKey } from '@/features/api-keys/utils/api-key.utils';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import { notify } from '@/services/notification.service';

export const apiKeyKeys = {
  list: (websiteId: string) => [...websiteKeys.detail(websiteId), 'api-keys'] as const,
};

/** Writes a key (never the secret) into the cached list. */
export function writeApiKey(queryClient: QueryClient, key: ApiKey): void {
  queryClient.setQueryData<ApiKey[]>(apiKeyKeys.list(key.website_id), (current) =>
    current ? upsertApiKey(current, key) : current,
  );
}

export function useApiKeysQuery(websiteId: string) {
  return useQuery({
    queryKey: apiKeyKeys.list(websiteId),
    queryFn: () => apiKeysApi.list(websiteId),
  });
}

/**
 * Secret-bearing mutations (create, rotate) keep nothing after they settle: `gcTime: 0` drops
 * the mutation (and the one-time key in its result) from the cache as soon as it is reset.
 */
const SECRET_MUTATION_OPTIONS = { gcTime: 0, meta: { suppressErrorToast: true } } as const;

export function useCreateApiKeyMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    ...SECRET_MUTATION_OPTIONS,
    mutationFn: ({ payload, idempotencyKey }: { payload: ApiKeyCreate; idempotencyKey: string }) =>
      apiKeysApi.create(websiteId, payload, idempotencyKey),
    onSuccess: ({ key }) => {
      writeApiKey(queryClient, key);
    },
  });
}

export function useRotateApiKeyMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    ...SECRET_MUTATION_OPTIONS,
    mutationFn: ({ keyId, idempotencyKey }: { keyId: string; idempotencyKey: string }) =>
      apiKeysApi.rotate(websiteId, keyId, idempotencyKey),
    onSuccess: ({ key }) => {
      writeApiKey(queryClient, key);
      // The old key was revoked server-side; its new state arrives with the refetch.
      void queryClient.invalidateQueries({ queryKey: apiKeyKeys.list(websiteId) });
    },
  });
}

export function useUpdateApiKeyMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ keyId, payload }: { keyId: string; payload: ApiKeyUpdate }) =>
      apiKeysApi.update(websiteId, keyId, payload),
    meta: { suppressErrorToast: true },
    onSuccess: (key) => {
      writeApiKey(queryClient, key);
    },
  });
}

/** Pause or resume: an optimistic toggle, rolled back if the server refuses. */
export function useToggleApiKeyMutation(websiteId: string) {
  const queryClient = useQueryClient();
  const listKey = apiKeyKeys.list(websiteId);
  return useMutation({
    mutationFn: ({ key, active }: { key: ApiKey; active: boolean }) =>
      apiKeysApi.update(websiteId, key.id, { is_active: active }),
    onMutate: async ({ key, active }) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const previous = queryClient.getQueryData<ApiKey[]>(listKey);
      writeApiKey(queryClient, { ...key, is_active: active });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(listKey, context.previous);
      }
    },
    onSuccess: (key, { active }) => {
      writeApiKey(queryClient, key);
      notify.success(active ? `${key.name} resumed` : `${key.name} paused`);
    },
  });
}

export function useRevokeApiKeyMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: ApiKey) => apiKeysApi.revoke(websiteId, key.id),
    onSuccess: (_result, key) => {
      void queryClient.invalidateQueries({ queryKey: apiKeyKeys.list(websiteId) });
      notify.success(`${key.name} revoked`, 'It stopped working immediately.');
    },
  });
}
