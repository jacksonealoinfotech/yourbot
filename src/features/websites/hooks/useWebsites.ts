import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { HTTP_STATUS } from '@/constants/api.constants';
import { websitesApi } from '@/features/websites/api/websites.api';
import type {
  IndexingJob,
  RefreshRequest,
  Website,
  WebsiteCreate,
  WebsiteStatusResponse,
  WebsiteUpdate,
} from '@/features/websites/types/website.types';
import { isJobActive } from '@/features/websites/utils/website.utils';
import { notify } from '@/services/notification.service';
import type { PaginationParams } from '@/types';
import { isApiError } from '@/utils/error.utils';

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
};

/** A missing website is an expected outcome on the detail screen, not a toast. */
const notFoundIsHandled = (error: unknown) =>
  isApiError(error) && error.status === HTTP_STATUS.NOT_FOUND;

export function useWebsitesQuery(params: PaginationParams) {
  return useQuery({
    queryKey: websiteKeys.list(params),
    queryFn: () => websitesApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useWebsiteQuery(websiteId: string) {
  return useQuery({
    queryKey: websiteKeys.detail(websiteId),
    queryFn: () => websitesApi.get(websiteId),
    meta: { suppressErrorToast: true },
    retry: (failureCount, error) => !notFoundIsHandled(error) && failureCount < 2,
  });
}

/** How often the status is polled while a job runs. */
export const ACTIVE_JOB_POLL_MS = 5000;

export function useWebsiteStatusQuery(websiteId: string) {
  return useQuery({
    queryKey: websiteKeys.status(websiteId),
    queryFn: () => websitesApi.status(websiteId),
    refetchInterval: (query) =>
      isJobActive(query.state.data?.latest_job) ? ACTIVE_JOB_POLL_MS : false,
  });
}

/**
 * When the latest job finishes, the website's counts, pages, contacts and job history change:
 * refetch them once, on the transition from running to finished.
 */
export function useRefetchOnJobFinished(websiteId: string, latestJob: IndexingJob | null) {
  const queryClient = useQueryClient();
  const previous = useRef<{ id: string; active: boolean } | null>(null);
  const jobId = latestJob?.id ?? null;
  const active = isJobActive(latestJob);

  useEffect(() => {
    const before = previous.current;
    previous.current = jobId ? { id: jobId, active } : null;
    if (before?.active && before.id === jobId && !active) {
      void queryClient.invalidateQueries({ queryKey: websiteKeys.detail(websiteId) });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
    }
  }, [queryClient, websiteId, jobId, active]);
}

export function useWebsiteJobsQuery(websiteId: string) {
  return useQuery({
    queryKey: websiteKeys.jobs(websiteId),
    queryFn: () => websitesApi.jobs(websiteId),
  });
}

export function useWebsitePagesQuery(websiteId: string, params: PaginationParams) {
  return useQuery({
    queryKey: websiteKeys.pageList(websiteId, params),
    queryFn: () => websitesApi.pages(websiteId, params),
    placeholderData: keepPreviousData,
  });
}

export function useWebsitePageQuery(websiteId: string, pageId: string | null) {
  return useQuery({
    queryKey: websiteKeys.page(websiteId, pageId ?? ''),
    queryFn: () => websitesApi.page(websiteId, pageId ?? ''),
    enabled: pageId !== null,
  });
}

export function useWebsiteContactsQuery(websiteId: string) {
  return useQuery({
    queryKey: websiteKeys.contacts(websiteId),
    queryFn: () => websitesApi.contacts(websiteId),
  });
}

/** Writes a job into the status cache, so the progress bar shows it immediately. */
function storeLatestJob(
  queryClient: ReturnType<typeof useQueryClient>,
  website: Pick<Website, 'id'> & Partial<Website>,
  job: IndexingJob,
) {
  queryClient.setQueryData<WebsiteStatusResponse>(websiteKeys.status(website.id), (current) =>
    current
      ? { ...current, latest_job: job }
      : website.status
        ? {
            website_id: website.id,
            status: website.status,
            page_count: website.page_count ?? 0,
            chunk_count: website.chunk_count ?? 0,
            last_indexed_at: website.last_indexed_at ?? null,
            is_ready: website.status === 'ready' || website.status === 'partially_ready',
            latest_job: job,
          }
        : current,
  );
}

export function useCreateWebsiteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: WebsiteCreate; idempotencyKey: string }) =>
      websitesApi.create(payload, idempotencyKey),
    meta: { suppressErrorToast: true },
    onSuccess: ({ website, job }) => {
      queryClient.setQueryData(websiteKeys.detail(website.id), website);
      storeLatestJob(queryClient, website, job);
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
      notify.success(`${website.name} added`, 'Indexing has started.');
    },
  });
}

export function useUpdateWebsiteMutation(websiteId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: WebsiteUpdate) => websitesApi.update(websiteId, payload),
    meta: { suppressErrorToast: true },
    onSuccess: (website) => {
      queryClient.setQueryData(websiteKeys.detail(website.id), website);
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
      notify.success('Settings saved');
    },
  });
}

export function useDeleteWebsiteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (website: Website) => websitesApi.remove(website.id),
    onSuccess: (_result, website) => {
      queryClient.removeQueries({ queryKey: websiteKeys.detail(website.id) });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
      notify.success(`${website.name} deleted`);
    },
  });
}

export function useRefreshWebsiteMutation(websiteId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RefreshRequest) => websitesApi.refresh(websiteId, payload),
    // QUOTA_EXCEEDED (cooldown) is shown as a countdown on the button instead of a toast.
    meta: { suppressErrorToast: true },
    onSuccess: ({ job, started }) => {
      storeLatestJob(queryClient, { id: websiteId }, job);
      void queryClient.invalidateQueries({ queryKey: websiteKeys.status(websiteId) });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.jobs(websiteId) });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.detail(websiteId), exact: true });
      if (started) {
        notify.success(
          'Refresh started',
          'Cached answers were cleared. Re-crawling your site now.',
        );
      } else {
        notify.info('Indexing is already running', 'Showing the job in progress.');
      }
    },
  });
}
