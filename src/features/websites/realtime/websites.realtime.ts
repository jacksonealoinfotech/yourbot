import type { QueryClient } from '@tanstack/react-query';

import {
  upsertJobInHistory,
  websiteKeys,
  writeLatestJob,
  writeWebsite,
} from '@/features/websites/hooks/websiteCache';
import type { IndexingJob, Website } from '@/features/websites/types/website.types';
import { notify } from '@/services/notification.service';
import { realtimeEvents } from '@/services/realtime/realtime.events';

function websiteName(queryClient: QueryClient, websiteId: string): string {
  return queryClient.getQueryData<Website>(websiteKeys.detail(websiteId))?.name ?? 'your website';
}

function announceFinishedJob(name: string, job: IndexingJob): void {
  const pages = `${job.pages_processed} pages processed, ${job.chunks_indexed} chunks indexed.`;
  switch (job.status) {
    case 'COMPLETED':
      notify.success(`Indexing finished for ${name}`, pages);
      return;
    case 'PARTIALLY_COMPLETED':
      notify.warning(
        `Indexing finished with some errors for ${name}`,
        `${job.pages_failed} pages failed. ${pages}`,
      );
      return;
    case 'FAILED':
      notify.error(`Indexing failed for ${name}`, job.error_message ?? undefined);
      return;
    case 'CANCELLED':
      notify.info(`Indexing was cancelled for ${name}`);
      return;
    default:
  }
}

/**
 * Keeps the website caches current from socket events. Full objects are written in place;
 * data the events do not carry (pages, contacts, list order) is invalidated, which refetches
 * only what is on screen.
 */
export function registerWebsiteRealtimeHandlers(queryClient: QueryClient): () => void {
  const unsubscribers = [
    realtimeEvents.on('website.created', ({ data }) => {
      queryClient.setQueryData(websiteKeys.detail(data.website_id), data.website);
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
    }),

    realtimeEvents.on('website.updated', ({ data }) => {
      writeWebsite(queryClient, data.website);
    }),

    realtimeEvents.on('website.deleted', ({ data }) => {
      // An open detail screen leaves on its own (it watches this event); drop the rest.
      queryClient.removeQueries({
        queryKey: websiteKeys.detail(data.website_id),
        type: 'inactive',
      });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.lists() });
    }),

    realtimeEvents.on('job.updated', ({ data }) => {
      writeLatestJob(queryClient, data.website_id, data.job);
      upsertJobInHistory(queryClient, data.website_id, data.job);
    }),

    realtimeEvents.on('job.finished', ({ data }) => {
      writeLatestJob(queryClient, data.website_id, data.job);
      upsertJobInHistory(queryClient, data.website_id, data.job);
      // Counts arrive with `website.updated`; pages and contacts have no events of their own.
      void queryClient.invalidateQueries({ queryKey: websiteKeys.pages(data.website_id) });
      void queryClient.invalidateQueries({ queryKey: websiteKeys.contacts(data.website_id) });
      void queryClient.invalidateQueries({
        queryKey: websiteKeys.detail(data.website_id),
        exact: true,
      });
      announceFinishedJob(websiteName(queryClient, data.website_id), data.job);
    }),
  ];

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };
}
