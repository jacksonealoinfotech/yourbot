import type { UsageSummary, VisitorStats } from '@/features/analytics/types/analytics.types';
import type { Block } from '@/features/blocks/types/block.types';
import type {
  FailureEvent,
  FailureReasonStat,
  FailureSummary,
} from '@/features/failures/types/failure.types';

import { WEBSITE_ID } from './websites.fixtures';

export function paged<TItem>(items: TItem[], page = 1, pageSize = 20, total = items.length) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return {
    items,
    meta: {
      page,
      page_size: pageSize,
      total_items: total,
      total_pages: totalPages,
      has_next: page < totalPages,
      has_previous: page > 1,
    },
  };
}

/** Days are relative to today (UTC), so the chart's period always contains them. */
function utcDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export function mockUsage(overrides: Partial<UsageSummary> = {}): UsageSummary {
  return {
    website_id: WEBSITE_ID,
    days: 30,
    total_requests: 1234,
    answered: 1000,
    no_answer: 150,
    blocked: 34,
    rate_limited: 20,
    errors: 30,
    cached_responses: 400,
    unique_visitors: 321,
    unique_ips: 300,
    conversations: 456,
    avg_latency_ms: 1430,
    daily: [
      { date: utcDaysAgo(2), requests: 97, unique_visitors: 41 },
      { date: utcDaysAgo(0), requests: 12, unique_visitors: 5 },
    ],
    ...overrides,
  };
}

export function mockVisitor(overrides: Partial<VisitorStats> = {}): VisitorStats {
  return {
    visitor_key: 'visitor-abc',
    visitor_id: 'visitor-abc',
    requests: 88,
    blocked_requests: 0,
    conversations: 6,
    ip_addresses: ['203.0.113.7', '198.51.100.4'],
    first_seen: '2026-12-01T09:00:00Z',
    last_seen: '2026-12-21T09:00:00Z',
    is_blocked: false,
    ...overrides,
  };
}

export function mockBlock(overrides: Partial<Block> = {}): Block {
  return {
    id: 'block-1',
    website_id: WEBSITE_ID,
    block_type: 'visitor',
    value: 'visitor-abc',
    reason: 'Spam',
    created_at: '2026-12-21T10:00:00Z',
    updated_at: '2026-12-21T10:00:00Z',
    ...overrides,
  };
}

export const ORIGIN_NOT_ALLOWED: FailureReasonStat = {
  reason: 'ORIGIN_NOT_ALLOWED',
  title: 'Origin not allowed',
  description: 'The key was used from a domain that is not in its allowed origins.',
  hint: 'Add the domain (e.g. https://www.example.com) to the key’s allowed origins.',
  responsibility: 'owner',
  count: 3,
  last_seen: '2026-12-21T10:00:00Z',
  websites_affected: 1,
};

export const RATE_LIMIT_VISITOR: FailureReasonStat = {
  reason: 'RATE_LIMIT_VISITOR',
  title: 'Visitor rate limit',
  description: 'One visitor sent too many messages in a short time.',
  hint: 'Nothing to do unless it keeps happening; block the visitor if it is abuse.',
  responsibility: 'visitor',
  count: 9,
  last_seen: '2026-12-21T11:00:00Z',
  websites_affected: 1,
};

export function mockFailureSummary(overrides: Partial<FailureSummary> = {}): FailureSummary {
  return {
    website_id: WEBSITE_ID,
    days: 30,
    total_requests: 120,
    total_failures: 12,
    failure_rate: 0.1,
    by_reason: [RATE_LIMIT_VISITOR, ORIGIN_NOT_ALLOWED],
    daily: [{ date: utcDaysAgo(1), failures: 12 }],
    ...overrides,
  };
}

export function mockFailure(overrides: Partial<FailureEvent> = {}): FailureEvent {
  const {
    count: _count,
    last_seen: _lastSeen,
    websites_affected: _affected,
    ...info
  } = ORIGIN_NOT_ALLOWED;
  return {
    id: 'failure-1',
    created_at: '2026-12-21T10:00:00Z',
    website_id: WEBSITE_ID,
    channel: 'widget',
    status: 'rejected',
    http_status: 403,
    failure: info,
    visitor_id: 'visitor-abc',
    ip_address: '203.0.113.7',
    origin: 'https://copycat.example',
    conversation_id: null,
    ...overrides,
  };
}
