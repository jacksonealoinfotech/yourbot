import type {
  IndexingJob,
  IndexingJobStatus,
  PageStatus,
  Website,
  WebsiteStatus,
} from '@/features/websites/types/website.types';

interface StatusMeta {
  label: string;
  /** Ant Design tag color. */
  color: string;
}

export const WEBSITE_STATUS_META: Record<WebsiteStatus, StatusMeta> = {
  pending: { label: 'Pending', color: 'default' },
  indexing: { label: 'Indexing', color: 'processing' },
  ready: { label: 'Ready', color: 'success' },
  partially_ready: { label: 'Partially ready', color: 'warning' },
  failed: { label: 'Failed', color: 'error' },
};

export const JOB_STATUS_META: Record<IndexingJobStatus, StatusMeta> = {
  PENDING: { label: 'Queued', color: 'default' },
  CRAWLING: { label: 'Crawling', color: 'processing' },
  EXTRACTING: { label: 'Extracting', color: 'processing' },
  EMBEDDING: { label: 'Embedding', color: 'processing' },
  INDEXING: { label: 'Indexing', color: 'processing' },
  COMPLETED: { label: 'Completed', color: 'success' },
  PARTIALLY_COMPLETED: { label: 'Partially completed', color: 'warning' },
  FAILED: { label: 'Failed', color: 'error' },
  CANCELLED: { label: 'Cancelled', color: 'default' },
};

export const PAGE_STATUS_META: Record<PageStatus, StatusMeta> = {
  discovered: { label: 'Discovered', color: 'default' },
  crawled: { label: 'Crawled', color: 'processing' },
  indexed: { label: 'Indexed', color: 'success' },
  skipped: { label: 'Skipped', color: 'default' },
  failed: { label: 'Failed', color: 'error' },
  removed: { label: 'Removed', color: 'default' },
};

const ACTIVE_JOB_STATUSES: ReadonlySet<IndexingJobStatus> = new Set([
  'PENDING',
  'CRAWLING',
  'EXTRACTING',
  'EMBEDDING',
  'INDEXING',
]);

export function isJobActive(job: Pick<IndexingJob, 'status'> | null | undefined): boolean {
  return job ? ACTIVE_JOB_STATUSES.has(job.status) : false;
}

/** The chatbot answers (and API keys can be created) only for these statuses. */
export function isWebsiteChatReady(website: Pick<Website, 'status'>): boolean {
  return website.status === 'ready' || website.status === 'partially_ready';
}

function ratio(done: number, total: number): number {
  return total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
}

/**
 * Estimated completion (0-100) following the worker's stages: crawling fills the first half
 * (pages fetched of pages discovered), embedding the second (pages processed of pages fetched).
 * The counts themselves are authoritative; this only drives the bar.
 */
export function estimateJobProgress(job: IndexingJob): number {
  switch (job.status) {
    case 'PENDING':
      return 0;
    case 'CRAWLING':
      return Math.round(45 * ratio(job.pages_crawled, job.total_pages_discovered));
    case 'EXTRACTING':
      return 50;
    case 'EMBEDDING':
      return Math.round(50 + 45 * ratio(job.pages_processed, job.pages_crawled));
    case 'INDEXING':
      return 97;
    case 'COMPLETED':
    case 'PARTIALLY_COMPLETED':
    case 'FAILED':
    case 'CANCELLED':
      return 100;
  }
}

/** Duration between two timestamps, e.g. `2m 05s`. */
export function formatDuration(startIso: string | null, endIso: string | null, now = Date.now()) {
  if (!startIso) {
    return '—';
  }
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : now;
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return '—';
  }
  const totalSeconds = Math.round((end - start) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

/** Renders a free-form `error_details` value as plain text. */
export function describeErrorValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}
