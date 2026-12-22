import {
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  type ConversationListParams,
  conversationsApi,
} from '@/features/chat/api/conversations.api';
import type { Conversation } from '@/features/chat/types/chat.types';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import { notify } from '@/services/notification.service';
import type { PaginatedResponse } from '@/types';

/** Messages are read in pages of this size, oldest first. */
export const MESSAGES_PAGE_SIZE = 50;

export const conversationKeys = {
  all: (websiteId: string) => [...websiteKeys.detail(websiteId), 'conversations'] as const,
  lists: (websiteId: string) => [...conversationKeys.all(websiteId), 'list'] as const,
  list: (websiteId: string, params: ConversationListParams) =>
    [...conversationKeys.lists(websiteId), params] as const,
  detail: (websiteId: string, conversationId: string) =>
    [...conversationKeys.all(websiteId), 'detail', conversationId] as const,
  messages: (websiteId: string, conversationId: string) =>
    [...conversationKeys.detail(websiteId, conversationId), 'messages'] as const,
};

/** Replaces a conversation row wherever it is cached (lists and detail). */
export function writeConversation(queryClient: QueryClient, conversation: Conversation): void {
  const websiteId = conversation.website_id;
  queryClient.setQueryData(conversationKeys.detail(websiteId, conversation.id), conversation);
  queryClient.setQueriesData<PaginatedResponse<Conversation>>(
    { queryKey: conversationKeys.lists(websiteId) },
    (current) =>
      current?.items.some((item) => item.id === conversation.id)
        ? {
            ...current,
            items: current.items.map((item) => (item.id === conversation.id ? conversation : item)),
          }
        : current,
  );
}

export function useConversationsQuery(websiteId: string, params: ConversationListParams) {
  return useQuery({
    queryKey: conversationKeys.list(websiteId, params),
    queryFn: () => conversationsApi.list(websiteId, params),
    placeholderData: keepPreviousData,
  });
}

export function useConversationQuery(websiteId: string, conversationId: string | null) {
  return useQuery({
    queryKey: conversationKeys.detail(websiteId, conversationId ?? ''),
    queryFn: () => conversationsApi.get(websiteId, conversationId ?? ''),
    enabled: conversationId !== null,
    meta: { suppressErrorToast: true },
  });
}

/** The thread, oldest first, loaded a page at a time ("Load later messages"). */
export function useConversationMessagesQuery(websiteId: string, conversationId: string | null) {
  return useInfiniteQuery({
    queryKey: conversationKeys.messages(websiteId, conversationId ?? ''),
    queryFn: ({ pageParam }) =>
      conversationsApi.messages(websiteId, conversationId ?? '', {
        page: pageParam,
        page_size: MESSAGES_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: conversationId !== null,
    meta: { suppressErrorToast: true },
  });
}

export function useDeleteConversationMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversation: Conversation) => conversationsApi.remove(websiteId, conversation.id),
    onSuccess: (_result, conversation) => {
      queryClient.removeQueries({
        queryKey: conversationKeys.detail(websiteId, conversation.id),
      });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists(websiteId) });
      notify.success('Conversation deleted');
    },
  });
}
