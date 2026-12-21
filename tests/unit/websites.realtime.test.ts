import { QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import { registerWebsiteRealtimeHandlers } from '@/features/websites/realtime/websites.realtime';
import type { IndexingJob, Website } from '@/features/websites/types/website.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';
import type { PaginatedResponse } from '@/types';

import { mockJob, mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';

function emit(type: string, data: unknown) {
  realtimeEvents.emit({ type, data, id: crypto.randomUUID(), ts: new Date().toISOString() });
}

const listKey = websiteKeys.list({ page: 1, page_size: 20 });

describe('website realtime handlers', () => {
  let queryClient: QueryClient;
  let unregister: () => void;

  beforeEach(() => {
    queryClient = new QueryClient();
    unregister = registerWebsiteRealtimeHandlers(queryClient);
  });

  afterEach(() => {
    unregister();
    vi.restoreAllMocks();
  });

  it('job.updated moves the progress bar and the job history in place', () => {
    const running = mockJob({ status: 'CRAWLING', pages_crawled: 1 });
    queryClient.setQueryData(websiteKeys.status(WEBSITE_ID), mockStatus(running));
    queryClient.setQueryData<IndexingJob[]>(websiteKeys.jobs(WEBSITE_ID), [running]);

    const progressed = {
      ...running,
      status: 'EMBEDDING' as const,
      pages_crawled: 8,
      updated_at: '2026-12-21T09:01:00Z',
    };
    emit('job.updated', { website_id: WEBSITE_ID, job: progressed });

    expect(
      queryClient.getQueryData<ReturnType<typeof mockStatus>>(websiteKeys.status(WEBSITE_ID))
        ?.latest_job,
    ).toEqual(progressed);
    expect(queryClient.getQueryData(websiteKeys.jobs(WEBSITE_ID))).toEqual([progressed]);
  });

  it('keeps a finished job finished when a coalesced progress event arrives late', () => {
    const finished = mockJob({
      status: 'COMPLETED',
      current_stage: 'Finished',
      updated_at: '2026-12-21T09:05:00Z',
    });
    queryClient.setQueryData(websiteKeys.status(WEBSITE_ID), mockStatus(finished));
    queryClient.setQueryData<IndexingJob[]>(websiteKeys.jobs(WEBSITE_ID), [finished]);

    // Seen against the real backend: job.updated (INDEXING) delivered after job.finished.
    emit('job.updated', {
      website_id: WEBSITE_ID,
      job: { ...finished, status: 'INDEXING', current_stage: 'Removing pages' },
    });

    expect(
      queryClient.getQueryData<ReturnType<typeof mockStatus>>(websiteKeys.status(WEBSITE_ID))
        ?.latest_job?.status,
    ).toBe('COMPLETED');
    expect(queryClient.getQueryData<IndexingJob[]>(websiteKeys.jobs(WEBSITE_ID))?.[0]?.status).toBe(
      'COMPLETED',
    );
  });

  it('drops a progress state older than the one shown', () => {
    const current = mockJob({ status: 'EMBEDDING', updated_at: '2026-12-21T09:02:00Z' });
    queryClient.setQueryData(websiteKeys.status(WEBSITE_ID), mockStatus(current));

    emit('job.updated', {
      website_id: WEBSITE_ID,
      job: { ...current, status: 'CRAWLING', updated_at: '2026-12-21T09:01:00Z' },
    });

    expect(
      queryClient.getQueryData<ReturnType<typeof mockStatus>>(websiteKeys.status(WEBSITE_ID))
        ?.latest_job?.status,
    ).toBe('EMBEDDING');
  });

  it('ignores progress of an older job than the one shown', () => {
    const newer = mockJob({ id: 'job-new', created_at: '2026-12-21T10:00:00Z' });
    queryClient.setQueryData(websiteKeys.status(WEBSITE_ID), mockStatus(newer));

    emit('job.updated', {
      website_id: WEBSITE_ID,
      job: mockJob({ id: 'job-old', created_at: '2026-12-21T09:00:00Z', status: 'CRAWLING' }),
    });

    expect(
      queryClient.getQueryData<ReturnType<typeof mockStatus>>(websiteKeys.status(WEBSITE_ID))
        ?.latest_job?.id,
    ).toBe('job-new');
  });

  it('job.finished toasts with the outcome and refetches pages and contacts', () => {
    const success = vi.spyOn(toast, 'warning');
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    queryClient.setQueryData(websiteKeys.detail(WEBSITE_ID), mockWebsite({ name: 'Shop' }));

    emit('job.finished', {
      website_id: WEBSITE_ID,
      job: mockJob({ status: 'PARTIALLY_COMPLETED', pages_failed: 2 }),
    });

    expect(success).toHaveBeenCalledTimes(1);
    const [title, options] = success.mock.calls[0] ?? [];
    expect(title).toBe('Indexing finished with some errors for Shop');
    expect(options?.description).toContain('2 pages failed');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: websiteKeys.pages(WEBSITE_ID) });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: websiteKeys.contacts(WEBSITE_ID) });
  });

  it('website.updated replaces the website in the detail, list and status caches', () => {
    queryClient.setQueryData(websiteKeys.detail(WEBSITE_ID), mockWebsite());
    queryClient.setQueryData<PaginatedResponse<Website>>(listKey, {
      items: [mockWebsite(), mockWebsite({ id: 'other' })],
      meta: {
        page: 1,
        page_size: 20,
        total_items: 2,
        total_pages: 1,
        has_next: false,
        has_previous: false,
      },
    });
    queryClient.setQueryData(websiteKeys.status(WEBSITE_ID), mockStatus());

    const updated = mockWebsite({ status: 'indexing', page_count: 50 });
    emit('website.updated', { website_id: WEBSITE_ID, website: updated });

    expect(queryClient.getQueryData(websiteKeys.detail(WEBSITE_ID))).toEqual(updated);
    expect(
      queryClient.getQueryData<PaginatedResponse<Website>>(listKey)?.items.map((w) => w.status),
    ).toEqual(['indexing', 'ready']);
    expect(queryClient.getQueryData(websiteKeys.status(WEBSITE_ID))).toMatchObject({
      status: 'indexing',
      page_count: 50,
      is_ready: false,
    });
  });

  it('website.created and website.deleted refresh the list', () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    queryClient.setQueryData(websiteKeys.detail(WEBSITE_ID), mockWebsite());

    emit('website.created', { website_id: 'new', website: mockWebsite({ id: 'new' }) });
    emit('website.deleted', { website_id: WEBSITE_ID });

    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: websiteKeys.lists() });
    expect(queryClient.getQueryData(websiteKeys.detail(WEBSITE_ID))).toBeUndefined();
  });
});
