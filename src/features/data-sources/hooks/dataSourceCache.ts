import type { QueryClient } from '@tanstack/react-query';

import type {
  DataSource,
  DataSourceListParams,
} from '@/features/data-sources/types/data-source.types';
import type { PaginatedResponse } from '@/types';

export const dataSourceKeys = {
  all: ['data-sources'] as const,
  formats: () => [...dataSourceKeys.all, 'formats'] as const,
  lists: () => [...dataSourceKeys.all, 'list'] as const,
  list: (params: DataSourceListParams) => [...dataSourceKeys.lists(), params] as const,
  details: () => [...dataSourceKeys.all, 'detail'] as const,
  detail: (sourceId: string) => [...dataSourceKeys.details(), sourceId] as const,
  schema: (sourceId: string) => [...dataSourceKeys.detail(sourceId), 'schema'] as const,
  preview: (sourceId: string, dataset: string) =>
    [...dataSourceKeys.detail(sourceId), 'preview', dataset] as const,
};

type ListPage = PaginatedResponse<DataSource>;

/**
 * Edits cached data without making it look fresh. `setQueryData` clears "invalidated" and resets
 * the age, so a live update to one row would otherwise stop a list that is known to be out of
 * date (a source was added elsewhere) from refetching when it is opened again.
 */
function patchQuery(queryClient: QueryClient, key: readonly unknown[], data: unknown): void {
  const state = queryClient.getQueryState(key);
  queryClient.setQueryData(key, data, { updatedAt: state?.dataUpdatedAt });
  if (state?.isInvalidated) {
    void queryClient.invalidateQueries({ queryKey: key, exact: true, refetchType: 'none' });
  }
}

function listParams(key: readonly unknown[]): DataSourceListParams {
  const params = key[2];
  return typeof params === 'object' && params !== null ? params : {};
}

/** Whether a list query with these params should contain the source. */
function belongsTo(params: DataSourceListParams, source: DataSource): boolean {
  return !params.website_id || source.website_ids.includes(params.website_id);
}

/** The newest state of a source anywhere in the cache, used to drop out-of-order events. */
export function cachedDataSource(
  queryClient: QueryClient,
  sourceId: string,
): DataSource | undefined {
  const detail = queryClient.getQueryData<DataSource>(dataSourceKeys.detail(sourceId));
  if (detail) {
    return detail;
  }
  for (const [, page] of queryClient.getQueriesData<ListPage>({
    queryKey: dataSourceKeys.lists(),
  })) {
    const found = page?.items.find((item) => item.id === sourceId);
    if (found) {
      return found;
    }
  }
  return undefined;
}

/**
 * Writes a full source (from a response or an event) into every cache that shows it. A list
 * whose membership changes (a website linked or unlinked) is refetched instead, so its order
 * and counts stay the server's. Older states than the cached one are ignored.
 */
export function writeDataSource(queryClient: QueryClient, source: DataSource): void {
  const current = cachedDataSource(queryClient, source.id);
  if (current && current.updated_at > source.updated_at) {
    return;
  }

  if (queryClient.getQueryData(dataSourceKeys.detail(source.id))) {
    patchQuery(queryClient, dataSourceKeys.detail(source.id), source);
  }

  for (const [key, page] of queryClient.getQueriesData<ListPage>({
    queryKey: dataSourceKeys.lists(),
  })) {
    if (!page) {
      continue;
    }
    const contains = page.items.some((item) => item.id === source.id);
    const belongs = belongsTo(listParams(key), source);
    if (contains && belongs) {
      patchQuery(queryClient, key, {
        ...page,
        items: page.items.map((item) => (item.id === source.id ? source : item)),
      });
    } else if (contains !== belongs) {
      void queryClient.invalidateQueries({ queryKey: key, exact: true });
    }
  }
}

/** Drops a deleted source from the cache and refetches the lists that showed it. */
export function removeDataSource(queryClient: QueryClient, sourceId: string): void {
  queryClient.removeQueries({ queryKey: dataSourceKeys.detail(sourceId), type: 'inactive' });
  for (const [key, page] of queryClient.getQueriesData<ListPage>({
    queryKey: dataSourceKeys.lists(),
  })) {
    if (page?.items.some((item) => item.id === sourceId)) {
      queryClient.setQueryData<ListPage>(key, {
        ...page,
        items: page.items.filter((item) => item.id !== sourceId),
        meta: { ...page.meta, total_items: Math.max(0, page.meta.total_items - 1) },
      });
      void queryClient.invalidateQueries({ queryKey: key, exact: true });
    }
  }
}
