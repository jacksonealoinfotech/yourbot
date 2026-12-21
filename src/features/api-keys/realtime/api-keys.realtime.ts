import type { QueryClient } from '@tanstack/react-query';

import { writeApiKey } from '@/features/api-keys/hooks/useApiKeys';
import { realtimeEvents } from '@/services/realtime/realtime.events';

/** Key events carry the full key (never the secret), so the list is updated in place. */
export function registerApiKeyRealtimeHandlers(queryClient: QueryClient): () => void {
  const unsubscribers = (['api_key.created', 'api_key.updated', 'api_key.revoked'] as const).map(
    (type) =>
      realtimeEvents.on(type, ({ data }) => {
        writeApiKey(queryClient, data.key);
      }),
  );
  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
