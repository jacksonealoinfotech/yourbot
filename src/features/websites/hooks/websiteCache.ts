import type { QueryClient } from '@tanstack/react-query';

import type {
  IndexingJob,
  Website,
  WebsiteStatusResponse,
} from '@/features/websites/types/website.types';
import { isJobActive, isWebsiteChatReady } from '@/features/websites/utils/website.utils';
import type { PaginatedResponse, PaginationParams } from '@/types';

export const websiteKeys = {
  all: ['websites'] as const,
  lists: () => [...websiteKeys.all, 'list'] as const,
  list: (params: PaginationParams) => [...websiteKeys.lists(), params] as const,
  details: () => [...websiteKeys.all, 'detail'] as const,
  detail: (websiteId: string) => [...websiteKeys.details(), websiteId] as const,
  status: (websiteId: string) => [...websiteKeys.detail(websiteId), 'status'] as const,
  jobs: (websiteId: string) => [...websiteKeys.detail(websiteId), 'jobs'] as const,
  pages: (websiteId: string) => [...websiteKeys.detail(websiteId), 'pages'] as const,
  pageList: (websiteId: string, params: PaginationParams) =>
    [...websiteKeys.pages(websiteId), 'list', params] as const,
  page: (websiteId: string, pageId: string) =>
    [...websiteKeys.pages(websiteId), 'detail', pageId] as const,
  contacts: (websiteId: string) => [...websiteKeys.detail(websiteId), 'contacts'] as const,
  starterQuestions: (websiteId: string) =>
    [...websiteKeys.detail(websiteId), 'starter-questions'] as const,
};

/** Mutation key of the delete, so a socket event can tell it apart from a delete elsewhere. */
export const deleteWebsiteMutationKey = (websiteId: string) =>
  [...websiteKeys.detail(websiteId), 'delete'] as const;

/**
 * Whether `next` is a later state of the same job. Progress events are coalesced and can arrive
 * after `job.finished`, so an active state never replaces a finished one, and older states
 * (by `updated_at`) are dropped.
 */
function isLaterStateOfJob(current: IndexingJob, next: IndexingJob): boolean {
  if (!isJobActive(current) && isJobActive(next)) {
    return false;
  }
  return next.updated_at >= current.updated_at;
}

/** A job replaces the shown one when it is a later state of it, or a newer job. */
function supersedes(current: IndexingJob | null, next: IndexingJob): boolean {
  if (current === null) {
    return true;
  }
  if (current.id === next.id) {
    return isLaterStateOfJob(current, next);
  }
  return next.created_at >= current.created_at;
}

/**
 * Writes a job into the status cache so the progress bar shows it immediately. Without a cached
 * status, one is built from `website` when given; otherwise nothing is written (no one shows it).
 */
export function writeLatestJob(
  queryClient: QueryClient,
  websiteId: string,
  job: IndexingJob,
  website?: Website,
): void {
  queryClient.setQueryData<WebsiteStatusResponse>(websiteKeys.status(websiteId), (current) => {
    if (current) {
      return supersedes(current.latest_job, job) ? { ...current, latest_job: job } : current;
    }
    if (!website) {
      return current;
    }
    return {
      website_id: website.id,
      status: website.status,
      page_count: website.page_count,
      chunk_count: website.chunk_count,
      last_indexed_at: website.last_indexed_at,
      is_ready: isWebsiteChatReady(website),
      latest_job: job,
    };
  });
}

/** Puts a job into the cached history (newest first), replacing its older state. */
export function upsertJobInHistory(
  queryClient: QueryClient,
  websiteId: string,
  job: IndexingJob,
): void {
  queryClient.setQueryData<IndexingJob[]>(websiteKeys.jobs(websiteId), (current) => {
    if (!current) {
      return current;
    }
    const index = current.findIndex((item) => item.id === job.id);
    if (index === -1) {
      return [job, ...current];
    }
    const existing = current[index];
    if (existing && !isLaterStateOfJob(existing, job)) {
      return current;
    }
    const next = [...current];
    next[index] = job;
    return next;
  });
}

/** Writes a full website (from a mutation or an event) into every cache that shows it. */
export function writeWebsite(queryClient: QueryClient, website: Website): void {
  queryClient.setQueryData(websiteKeys.detail(website.id), website);
  queryClient.setQueriesData<PaginatedResponse<Website>>(
    { queryKey: websiteKeys.lists() },
    (current) =>
      current && current.items.some((item) => item.id === website.id)
        ? {
            ...current,
            items: current.items.map((item) => (item.id === website.id ? website : item)),
          }
        : current,
  );
  queryClient.setQueryData<WebsiteStatusResponse>(websiteKeys.status(website.id), (current) =>
    current
      ? {
          ...current,
          status: website.status,
          page_count: website.page_count,
          chunk_count: website.chunk_count,
          last_indexed_at: website.last_indexed_at,
          is_ready: isWebsiteChatReady(website),
        }
      : current,
  );
}
