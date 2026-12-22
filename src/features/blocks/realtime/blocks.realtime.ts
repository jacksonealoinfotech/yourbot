import type { QueryClient } from '@tanstack/react-query';

import { invalidateVisitors, removeBlock, writeBlock } from '@/features/blocks/hooks/useBlocks';
import { realtimeEvents } from '@/services/realtime/realtime.events';

/** Block events carry the full block: the list is updated in place, visitor flags refetch. */
export function registerBlockRealtimeHandlers(queryClient: QueryClient): () => void {
  const unsubscribers = [
    realtimeEvents.on('block.created', ({ data }) => {
      writeBlock(queryClient, data.block);
      void invalidateVisitors(queryClient, data.website_id);
    }),
    realtimeEvents.on('block.deleted', ({ data }) => {
      removeBlock(queryClient, data.website_id, data.block.id);
      void invalidateVisitors(queryClient, data.website_id);
    }),
  ];
  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
