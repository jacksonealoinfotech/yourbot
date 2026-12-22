import type { QueryClient } from '@tanstack/react-query';

import {
  cachedDataSource,
  dataSourceKeys,
  removeDataSource,
  writeDataSource,
} from '@/features/data-sources/hooks/dataSourceCache';
import type { DataSource, DataSourceStatus } from '@/features/data-sources/types/data-source.types';
import { notify } from '@/services/notification.service';
import { realtimeEvents } from '@/services/realtime/realtime.events';
import { formatNumber } from '@/utils/format.utils';

function announce(source: DataSource): void {
  if (source.status === 'ready') {
    notify.success(
      `${source.name} is ready`,
      `${formatNumber(source.rows_synced)} rows synced. The chatbot can answer from them now.`,
    );
  } else if (source.status === 'failed') {
    notify.error(`${source.name} failed to sync`, source.error_message ?? undefined);
  }
}

/**
 * Data source events carry the full source. They update the caches in place and announce when
 * a sync finishes. Only a known change of status is announced (a rename of a ready source is
 * not), so the last status seen is remembered per source.
 */
export function registerDataSourceRealtimeHandlers(queryClient: QueryClient): () => void {
  const lastStatus = new Map<string, DataSourceStatus>();

  const previousStatus = (sourceId: string): DataSourceStatus | undefined =>
    lastStatus.get(sourceId) ?? cachedDataSource(queryClient, sourceId)?.status;

  const unsubscribers = [
    realtimeEvents.on('data_source.created', ({ data }) => {
      lastStatus.set(data.data_source_id, data.data_source.status);
      queryClient.setQueryData(dataSourceKeys.detail(data.data_source_id), data.data_source);
      void queryClient.invalidateQueries({ queryKey: dataSourceKeys.lists() });
    }),

    realtimeEvents.on('data_source.updated', ({ data }) => {
      const before = previousStatus(data.data_source_id);
      const current = cachedDataSource(queryClient, data.data_source_id);
      // Coalesced events can arrive late; an older state never replaces a newer one.
      if (current && current.updated_at > data.data_source.updated_at) {
        return;
      }
      lastStatus.set(data.data_source_id, data.data_source.status);
      writeDataSource(queryClient, data.data_source);
      if (before !== undefined && before !== data.data_source.status) {
        announce(data.data_source);
      }
      // A finished sync changes the tables the schema reports as selected.
      if (data.data_source.status === 'ready' && before !== 'ready') {
        void queryClient.invalidateQueries({
          queryKey: dataSourceKeys.schema(data.data_source_id),
        });
      }
    }),

    realtimeEvents.on('data_source.deleted', ({ data }) => {
      lastStatus.delete(data.data_source_id);
      removeDataSource(queryClient, data.data_source_id);
    }),
  ];

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
