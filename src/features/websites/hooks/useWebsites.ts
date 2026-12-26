import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { HTTP_STATUS } from '@/constants/api.constants';
import { websitesApi } from '@/features/websites/api/websites.api';
import {
  deleteWebsiteMutationKey,
  upsertJobInHistory,
  websiteKeys,
  writeLatestJob,
  writeWebsite,
} from '@/features/websites/hooks/websiteCache';
import type {
  IndexingJob,
  RefreshRequest,
  StarterQuestionsUpdate,
  Website,
  WebsiteCreate,
  WebsiteUpdate,
} from '@/features/websites/types/website.types';
import { isJobActive } from '@/features/websites/utils/website.utils';
import { notify } from '@/services/notification.service';
import { useIsRealtimeLive } from '@/stores/realtime.store';
import type { PaginationParams } from '@/types';
import { isApiError } from '@/utils/error.utils';

export { websiteKeys } from '@/features/websites/hooks/websiteCache';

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

/** Progress arrives over the socket; polling is only the fallback while it is down. */
export function useWebsiteStatusQuery(websiteId: string) {
  const live = useIsRealtimeLive();
  return useQuery({
    queryKey: websiteKeys.status(websiteId),
    queryFn: () => websitesApi.status(websiteId),
    refetchInterval: live
      ? false
      : (query) => (isJobActive(query.state.data?.latest_job) ? ACTIVE_JOB_POLL_MS : false),
  });
}

/**
 * Polling fallback: when the latest job finishes, the website's counts, pages, contacts and job
 * history change, so refetch them once on the transition. While the socket is live,
 * `job.finished` does this instead.
 */
export function useRefetchOnJobFinished(websiteId: string, latestJob: IndexingJob | null) {
  const queryClient = useQueryClient();
  const live = useIsRealtimeLive();
  const previous = useRef<{ id: string; active: boolean } | null>(null);
  const jobId = latestJob?.id ?? null;
  const active = isJobActive(latestJob);

  useEffect(() => {
    const before = previous.current;
    previous.current = jobId ? { id: jobId, active } : null;
    if (!live && before?.active && before.id === jobId && !active) {
      void queryClient.invalidateQueries({ queryKey: websiteKeys.detail(websiteId) });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
    }
  }, [queryClient, websiteId, jobId, active, live]);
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

export function useStarterQuestionsQuery(websiteId: string) {
  return useQuery({
    queryKey: websiteKeys.starterQuestions(websiteId),
    queryFn: () => websitesApi.starterQuestions(websiteId),
    meta: { suppressErrorToast: true },
  });
}

export function useUpdateStarterQuestionsMutation(websiteId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: StarterQuestionsUpdate) =>
      websitesApi.updateStarterQuestions(websiteId, payload),
    meta: { suppressErrorToast: true },
    onSuccess: (saved) => {
      queryClient.setQueryData(websiteKeys.starterQuestions(websiteId), saved);
      notify.success(
        saved.is_default ? 'Default questions restored' : 'Starter questions saved',
        'Visitors see the change the next time the chat loads.',
      );
    },
  });
}

export function useCreateWebsiteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: WebsiteCreate; idempotencyKey: string }) =>
      websitesApi.create(payload, idempotencyKey),
    meta: { suppressErrorToast: true },
    onSuccess: ({ website, job }) => {
      writeWebsite(queryClient, website);
      writeLatestJob(queryClient, website.id, job, website);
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
      writeWebsite(queryClient, website);
      notify.success('Settings saved');
    },
  });
}

export function useDeleteWebsiteMutation(websiteId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: deleteWebsiteMutationKey(websiteId),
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
      writeLatestJob(
        queryClient,
        websiteId,
        job,
        queryClient.getQueryData(websiteKeys.detail(websiteId)),
      );
      upsertJobInHistory(queryClient, websiteId, job);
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
