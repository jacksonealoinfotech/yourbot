import type { QueryClient } from '@tanstack/react-query';

import {
  chatbotHealthKeys,
  HEALTH_KEY_PART,
} from '@/features/chatbot-health/hooks/useChatbotHealth';
import type { DataSource } from '@/features/data-sources/types/data-source.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';
import type { RealtimeEventType } from '@/services/realtime/realtime.types';

const WEBSITE_EVENTS = [
  'website.updated',
  'job.finished',
  'api_key.created',
  'api_key.updated',
  'api_key.revoked',
] as const satisfies readonly RealtimeEventType[];

interface SourceSnapshot {
  status: string;
  websiteIds: string[];
}

function snapshot(source: DataSource): SourceSnapshot {
  return { status: source.status, websiteIds: [...source.website_ids].sort() };
}

/**
 * The health checks depend on the website, its keys and its data sources. When one of them
 * changes, an open health card checks again (closed ones are only marked stale).
 */
export function registerChatbotHealthRealtimeHandlers(queryClient: QueryClient): () => void {
  const seen = new Map<string, SourceSnapshot>();
  const refetch = (websiteId: string) => {
    void queryClient.invalidateQueries({ queryKey: chatbotHealthKeys.detail(websiteId) });
  };
  const refetchAll = (websiteIds: string[]) => {
    for (const websiteId of websiteIds) {
      refetch(websiteId);
    }
  };

  const unsubscribers = [
    ...WEBSITE_EVENTS.map((type) =>
      realtimeEvents.on(type, ({ data }) => {
        refetch(data.website_id);
      }),
    ),
    realtimeEvents.on('data_source.created', ({ data }) => {
      seen.set(data.data_source_id, snapshot(data.data_source));
      refetchAll(data.data_source.website_ids);
    }),
    realtimeEvents.on('data_source.updated', ({ data }) => {
      // Progress events arrive every second during a sync; only a new status or new links
      // change what the "Databases" check says.
      const before = seen.get(data.data_source_id);
      const after = snapshot(data.data_source);
      seen.set(data.data_source_id, after);
      if (!before) {
        if (data.data_source.status === 'ready' || data.data_source.status === 'failed') {
          refetchAll(after.websiteIds);
        }
        return;
      }
      if (before.status !== after.status || before.websiteIds.join() !== after.websiteIds.join()) {
        refetchAll([...new Set([...before.websiteIds, ...after.websiteIds])]);
      }
    }),
    realtimeEvents.on('data_source.deleted', ({ data }) => {
      const before = seen.get(data.data_source_id);
      seen.delete(data.data_source_id);
      if (before) {
        refetchAll(before.websiteIds);
      } else {
        void queryClient.invalidateQueries({
          predicate: (query) => query.queryKey.includes(HEALTH_KEY_PART),
        });
      }
    }),
  ];

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
