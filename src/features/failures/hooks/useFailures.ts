import { keepPreviousData, type QueryClient, useQuery } from '@tanstack/react-query';

import { failuresApi } from '@/features/failures/api/failures.api';
import type { FailureEvent, FailureFilters } from '@/features/failures/types/failure.types';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import type { PaginatedResponse, PaginationParams } from '@/types';

export type FailureListParams = FailureFilters & PaginationParams;
export type FailureSummaryParams = Omit<FailureFilters, 'reason'>;

export const failureKeys = {
  all: (websiteId: string) => [...websiteKeys.detail(websiteId), 'failures'] as const,
  summaries: (websiteId: string) => [...failureKeys.all(websiteId), 'summary'] as const,
  summary: (websiteId: string, params: FailureSummaryParams) =>
    [...failureKeys.summaries(websiteId), params] as const,
  lists: (websiteId: string) => [...failureKeys.all(websiteId), 'list'] as const,
  list: (websiteId: string, params: FailureListParams) =>
    [...failureKeys.lists(websiteId), params] as const,
};

export function useFailureSummaryQuery(websiteId: string, params: FailureSummaryParams) {
  return useQuery({
    queryKey: failureKeys.summary(websiteId, params),
    queryFn: () => failuresApi.summary(websiteId, params),
    placeholderData: keepPreviousData,
  });
}

export function useFailuresQuery(websiteId: string, params: FailureListParams) {
  return useQuery({
    queryKey: failureKeys.list(websiteId, params),
    queryFn: () => failuresApi.list(websiteId, params),
    placeholderData: keepPreviousData,
  });
}

function matchesFilters(failure: FailureEvent, params: FailureListParams): boolean {
  return (
    (!params.reason || params.reason === failure.failure.reason) &&
    (!params.channel || params.channel === failure.channel)
  );
}

/**
 * A new failure from the socket: prepended to the first page of every cached table it belongs
 * in (newest first), so an open table shows it at once. Later pages shift by one, so they are
 * refetched instead. Summaries are refetched (only the visible ones load right away).
 */
export function prependFailure(
  queryClient: QueryClient,
  websiteId: string,
  failure: FailureEvent,
): void {
  for (const [key, data] of queryClient.getQueriesData<PaginatedResponse<FailureEvent>>({
    queryKey: failureKeys.lists(websiteId),
  })) {
    const params = key.at(-1) as FailureListParams | undefined;
    if (!data || !params || !matchesFilters(failure, params)) {
      continue;
    }
    if (data.items.some((item) => item.id === failure.id)) {
      continue;
    }
    if (params.page !== 1) {
      void queryClient.invalidateQueries({ queryKey: key, exact: true });
      continue;
    }
    const totalItems = data.meta.total_items + 1;
    const totalPages = Math.max(1, Math.ceil(totalItems / data.meta.page_size));
    queryClient.setQueryData<PaginatedResponse<FailureEvent>>(key, {
      items: [failure, ...data.items].slice(0, data.meta.page_size),
      meta: {
        ...data.meta,
        total_items: totalItems,
        total_pages: totalPages,
        has_next: data.meta.page < totalPages,
      },
    });
  }
  void queryClient.invalidateQueries({ queryKey: failureKeys.summaries(websiteId) });
}
