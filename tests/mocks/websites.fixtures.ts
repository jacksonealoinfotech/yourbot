import type {
  IndexingJob,
  Website,
  WebsiteStatusResponse,
} from '@/features/websites/types/website.types';

export const WEBSITE_ID = '3b1f0d6e-9a1c-4c55-8f0e-1d2c3b4a5f60';

/** A website shaped like the backend `WebsiteResponse`. */
export function mockWebsite(overrides: Partial<Website> = {}): Website {
  return {
    id: WEBSITE_ID,
    owner_id: '7f9c2ba4-e88f-4d2b-9a43-5a2f7c1d0e11',
    name: 'example.com',
    root_url: 'https://example.com/',
    domain: 'example.com',
    status: 'ready',
    page_count: 42,
    chunk_count: 310,
    contact_count: 2,
    cache_version: 1,
    is_suspended: false,
    suspended_reason: null,
    last_indexed_at: '2026-12-20T09:00:00Z',
    last_refresh_requested_at: null,
    crawl_config: {
      max_pages: 100,
      max_depth: 3,
      request_timeout_seconds: 20,
      max_retries: 2,
      request_delay_ms: 500,
      use_sitemap: true,
      render_javascript: 'auto',
      allowed_domains: [],
      include_patterns: [],
      exclude_patterns: [],
    },
    created_at: '2026-12-19T09:00:00Z',
    updated_at: '2026-12-20T09:00:00Z',
    ...overrides,
  };
}

/** A job shaped like the backend `IndexingJobResponse`. */
export function mockJob(overrides: Partial<IndexingJob> = {}): IndexingJob {
  return {
    id: '5d7e8f90-1a2b-4c3d-8e4f-5a6b7c8d9e01',
    website_id: WEBSITE_ID,
    job_type: 'crawl',
    status: 'PENDING',
    current_stage: null,
    total_pages_discovered: 0,
    pages_crawled: 0,
    pages_failed: 0,
    pages_processed: 0,
    pages_unchanged: 0,
    chunks_indexed: 0,
    error_message: null,
    error_details: [],
    attempt_count: 1,
    max_attempts: 3,
    started_at: null,
    completed_at: null,
    created_at: '2026-12-21T09:00:00Z',
    updated_at: '2026-12-21T09:00:00Z',
    ...overrides,
  };
}

export function mockStatus(job: IndexingJob | null = null): WebsiteStatusResponse {
  return {
    website_id: WEBSITE_ID,
    status: 'ready',
    page_count: 42,
    chunk_count: 310,
    last_indexed_at: '2026-12-20T09:00:00Z',
    is_ready: true,
    latest_job: job,
  };
}
