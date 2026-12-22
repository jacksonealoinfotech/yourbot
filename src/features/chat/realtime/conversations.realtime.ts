import type { QueryClient } from '@tanstack/react-query';

import { conversationKeys, writeConversation } from '@/features/chat/hooks/useConversations';
import { realtimeEvents } from '@/services/realtime/realtime.events';

/**
 * New conversations change list order and totals, so lists refetch. Updates are written in
 * place, and an open thread refetches its messages (the event carries counts, not messages).
 */
export function registerConversationRealtimeHandlers(queryClient: QueryClient): () => void {
  const unsubscribers = [
    realtimeEvents.on('conversation.created', ({ data }) => {
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists(data.website_id) });
    }),
    realtimeEvents.on('conversation.updated', ({ data }) => {
      writeConversation(queryClient, data.conversation);
      void queryClient.invalidateQueries({
        queryKey: conversationKeys.messages(data.website_id, data.conversation.id),
      });
    }),
  ];
  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
