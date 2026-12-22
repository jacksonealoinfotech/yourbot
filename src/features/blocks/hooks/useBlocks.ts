import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { analyticsKeys } from '@/features/analytics/hooks/useAnalytics';
import type { VisitorStats } from '@/features/analytics/types/analytics.types';
import { blocksApi } from '@/features/blocks/api/blocks.api';
import type { Block, BlockCreate } from '@/features/blocks/types/block.types';
import { blockAppliesToVisitor, upsertBlock } from '@/features/blocks/utils/block.utils';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import { notify } from '@/services/notification.service';
import type { PaginatedResponse } from '@/types';

export const blockKeys = {
  list: (websiteId: string) => [...websiteKeys.detail(websiteId), 'blocks'] as const,
};

export function writeBlock(queryClient: QueryClient, block: Block): void {
  queryClient.setQueryData<Block[]>(blockKeys.list(block.website_id), (current) =>
    current ? upsertBlock(current, block) : current,
  );
}

export function removeBlock(queryClient: QueryClient, websiteId: string, blockId: string): void {
  queryClient.setQueryData<Block[]>(blockKeys.list(websiteId), (current) =>
    current?.filter((item) => item.id !== blockId),
  );
}

/** `is_blocked` on visitor rows is derived from the blocklist, so it refetches after changes. */
export function invalidateVisitors(queryClient: QueryClient, websiteId: string): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: analyticsKeys.visitorLists(websiteId) });
}

export function useBlocksQuery(websiteId: string) {
  return useQuery({
    queryKey: blockKeys.list(websiteId),
    queryFn: () => blocksApi.list(websiteId),
  });
}

type VisitorPages = [readonly unknown[], PaginatedResponse<VisitorStats> | undefined][];

function setVisitorsBlocked(
  queryClient: QueryClient,
  websiteId: string,
  payload: BlockCreate,
): VisitorPages {
  const key = analyticsKeys.visitorLists(websiteId);
  const previous = queryClient.getQueriesData<PaginatedResponse<VisitorStats>>({ queryKey: key });
  queryClient.setQueriesData<PaginatedResponse<VisitorStats>>({ queryKey: key }, (current) =>
    current
      ? {
          ...current,
          items: current.items.map((visitor) =>
            blockAppliesToVisitor(payload, visitor) ? { ...visitor, is_blocked: true } : visitor,
          ),
        }
      : current,
  );
  return previous;
}

function restore(queryClient: QueryClient, snapshot: VisitorPages): void {
  for (const [key, data] of snapshot) {
    queryClient.setQueryData(key, data);
  }
}

/**
 * Blocks a visitor ID or IP. Visitor rows show as blocked straight away and roll back if the
 * server refuses. Errors are shown in the form, not as a toast.
 */
export function useCreateBlockMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BlockCreate) => blocksApi.create(websiteId, payload),
    meta: { suppressErrorToast: true },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: analyticsKeys.visitorLists(websiteId) });
      return { visitors: setVisitorsBlocked(queryClient, websiteId, payload) };
    },
    onError: (_error, _payload, context) => {
      if (context) {
        restore(queryClient, context.visitors);
      }
    },
    onSuccess: (block) => {
      writeBlock(queryClient, block);
      notify.success(
        block.block_type === 'ip' ? `IP ${block.value} blocked` : 'Visitor blocked',
        'Their chatbot requests are refused from now on.',
      );
    },
    onSettled: () => invalidateVisitors(queryClient, websiteId),
  });
}

/** Unblocks: the row leaves the list straight away and comes back if the server refuses. */
export function useDeleteBlockMutation(websiteId: string) {
  const queryClient = useQueryClient();
  const listKey = blockKeys.list(websiteId);
  return useMutation({
    mutationFn: (block: Block) => blocksApi.remove(websiteId, block.id),
    onMutate: async (block) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const previous = queryClient.getQueryData<Block[]>(listKey);
      removeBlock(queryClient, websiteId, block.id);
      return { previous };
    },
    onError: (_error, _block, context) => {
      if (context?.previous) {
        queryClient.setQueryData(listKey, context.previous);
      }
    },
    onSuccess: (_result, block) => {
      notify.success(
        block.block_type === 'ip' ? `IP ${block.value} unblocked` : 'Visitor unblocked',
      );
    },
    onSettled: () => invalidateVisitors(queryClient, websiteId),
  });
}
