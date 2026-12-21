import type { PaginatedResponse } from '@/types';

/**
 * Pages a full list on the client, in the backend's `{ items, meta }` shape, for the endpoints
 * that return plain arrays (jobs, contacts, API keys, blocks). An out-of-range page is clamped.
 */
export function paginateLocally<TItem>(
  allItems: readonly TItem[],
  page: number,
  pageSize: number,
): PaginatedResponse<TItem> {
  const size = Math.max(1, pageSize);
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * size;
  return {
    items: allItems.slice(start, start + size),
    meta: {
      page: current,
      page_size: size,
      total_items: totalItems,
      total_pages: totalPages,
      has_next: current < totalPages,
      has_previous: current > 1,
    },
  };
}
