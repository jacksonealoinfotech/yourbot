import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { analyticsKeys } from '@/features/analytics/hooks/useAnalytics';
import { registerAnalyticsRealtimeHandlers } from '@/features/analytics/realtime/analytics.realtime';
import { blockKeys } from '@/features/blocks/hooks/useBlocks';
import { registerBlockRealtimeHandlers } from '@/features/blocks/realtime/blocks.realtime';
import type { Block } from '@/features/blocks/types/block.types';
import { failureKeys, type FailureListParams } from '@/features/failures/hooks/useFailures';
import { registerFailureRealtimeHandlers } from '@/features/failures/realtime/failures.realtime';
import type { FailureEvent } from '@/features/failures/types/failure.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';
import type { RealtimeEventMap, RealtimeEventType } from '@/services/realtime/realtime.types';
import type { PaginatedResponse } from '@/types';

const SITE = 'site-1';

function failure(overrides: Partial<FailureEvent> = {}): FailureEvent {
  return {
    id: 'f-new',
    created_at: '2026-12-22T10:00:00Z',
    website_id: SITE,
    channel: 'widget',
    status: 'rejected',
    http_status: 403,
    failure: {
      reason: 'ORIGIN_NOT_ALLOWED',
      title: 'Origin not allowed',
      description: 'The key was used from a domain that is not in its allowed origins.',
      hint: 'Add the domain to the key.',
      responsibility: 'owner',
    },
    visitor_id: 'v-1',
    ip_address: '203.0.113.7',
    origin: 'https://evil.example',
    conversation_id: null,
    ...overrides,
  };
}

function page(items: FailureEvent[], pageNumber = 1, total = items.length) {
  return {
    items,
    meta: {
      page: pageNumber,
      page_size: 2,
      total_items: total,
      total_pages: Math.ceil(total / 2),
      has_next: pageNumber < Math.ceil(total / 2),
      has_previous: pageNumber > 1,
    },
  };
}

function emit<TType extends RealtimeEventType>(type: TType, data: RealtimeEventMap[TType]) {
  realtimeEvents.emit({ type, data, id: `evt-${type}`, ts: '2026-12-22T10:00:00Z' });
}

let queryClient: QueryClient;
let unregister: (() => void)[];

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  unregister = [
    registerAnalyticsRealtimeHandlers(queryClient),
    registerFailureRealtimeHandlers(queryClient),
    registerBlockRealtimeHandlers(queryClient),
  ];
});

afterEach(() => {
  for (const off of unregister) {
    off();
  }
  queryClient.clear();
});

describe('failure.recorded', () => {
  it('prepends to the first page of matching tables and keeps the page size', () => {
    const all: FailureListParams = { days: 30, page: 1, page_size: 2 };
    const sameReason: FailureListParams = { ...all, reason: 'ORIGIN_NOT_ALLOWED' };
    const otherReason: FailureListParams = { ...all, reason: 'INVALID_API_KEY' };
    const playgroundOnly: FailureListParams = { ...all, channel: 'playground' };
    const existing = [failure({ id: 'f-1' }), failure({ id: 'f-2' })];
    for (const params of [all, sameReason, otherReason, playgroundOnly]) {
      queryClient.setQueryData(failureKeys.list(SITE, params), page(existing, 1, 3));
    }

    emit('failure.recorded', { website_id: SITE, failure: failure() });

    const read = (params: FailureListParams) =>
      queryClient.getQueryData<PaginatedResponse<FailureEvent>>(failureKeys.list(SITE, params));
    expect(read(all)?.items.map((item) => item.id)).toEqual(['f-new', 'f-1']);
    expect(read(all)?.meta).toMatchObject({ total_items: 4, total_pages: 2, has_next: true });
    expect(read(sameReason)?.items[0]?.id).toBe('f-new');
    expect(read(otherReason)?.items[0]?.id).toBe('f-1');
    expect(read(playgroundOnly)?.items[0]?.id).toBe('f-1');
  });

  it('refetches later pages and the summaries instead of shifting them', () => {
    const second: FailureListParams = { days: 30, page: 2, page_size: 2 };
    queryClient.setQueryData(failureKeys.list(SITE, second), page([failure({ id: 'f-3' })], 2, 3));
    queryClient.setQueryData(failureKeys.summary(SITE, { days: 30 }), { total_failures: 3 });

    emit('failure.recorded', { website_id: SITE, failure: failure() });

    expect(queryClient.getQueryState(failureKeys.list(SITE, second))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(failureKeys.summary(SITE, { days: 30 }))?.isInvalidated).toBe(
      true,
    );
  });

  it('ignores a failure it already has', () => {
    const params: FailureListParams = { days: 30, page: 1, page_size: 2 };
    queryClient.setQueryData(failureKeys.list(SITE, params), page([failure()], 1, 1));

    emit('failure.recorded', { website_id: SITE, failure: failure() });

    expect(
      queryClient.getQueryData<PaginatedResponse<FailureEvent>>(failureKeys.list(SITE, params))
        ?.meta.total_items,
    ).toBe(1);
  });
});

describe('analytics.changed', () => {
  it('invalidates analytics for widget traffic and failure summaries for any channel', () => {
    queryClient.setQueryData(analyticsKeys.summary(SITE, 30), {});
    queryClient.setQueryData(failureKeys.summary(SITE, { days: 30 }), {});

    emit('analytics.changed', { website_id: SITE, channel: 'playground' });
    expect(queryClient.getQueryState(analyticsKeys.summary(SITE, 30))?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(failureKeys.summary(SITE, { days: 30 }))?.isInvalidated).toBe(
      true,
    );

    emit('analytics.changed', { website_id: SITE, channel: 'widget' });
    expect(queryClient.getQueryState(analyticsKeys.summary(SITE, 30))?.isInvalidated).toBe(true);
  });
});

describe('block events', () => {
  const block: Block = {
    id: 'b-1',
    website_id: SITE,
    block_type: 'ip',
    value: '203.0.113.7',
    reason: null,
    created_at: '2026-12-22T10:00:00Z',
    updated_at: '2026-12-22T10:00:00Z',
  };

  it('updates the blocks list in place and refetches visitor flags', () => {
    queryClient.setQueryData<Block[]>(blockKeys.list(SITE), []);
    const visitorsKey = analyticsKeys.visitors(SITE, { days: 30, page: 1, page_size: 20 });
    queryClient.setQueryData(visitorsKey, page([], 1, 0));

    emit('block.created', { website_id: SITE, block });
    expect(queryClient.getQueryData(blockKeys.list(SITE))).toEqual([block]);
    expect(queryClient.getQueryState(visitorsKey)?.isInvalidated).toBe(true);

    emit('block.deleted', { website_id: SITE, block });
    expect(queryClient.getQueryData(blockKeys.list(SITE))).toEqual([]);
  });
});
