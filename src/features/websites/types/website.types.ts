/** Website, page, contact and indexing-job models. Names match `docs/backend/openapi.json`. */

/** `WebsiteStatus` */
export type WebsiteStatus = 'pending' | 'indexing' | 'ready' | 'partially_ready' | 'failed';

/** `IndexingJobStatus` */
export type IndexingJobStatus =
  | 'PENDING'
  | 'CRAWLING'
  | 'EXTRACTING'
  | 'EMBEDDING'
  | 'INDEXING'
  | 'COMPLETED'
  | 'PARTIALLY_COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

/** `IndexingJobType` */
export type IndexingJobType = 'crawl' | 'reindex';

/** `JavaScriptRenderMode` */
export type JavaScriptRenderMode = 'never' | 'auto' | 'always';

/** `PageStatus` */
export type PageStatus = 'discovered' | 'crawled' | 'indexed' | 'skipped' | 'failed' | 'removed';

/** `ContactType` */
export type ContactType = 'phone' | 'email' | 'whatsapp';

/** `CrawlSettingsIn`: omitted fields keep the server default (create) or current value (update). */
export interface CrawlSettingsIn {
  max_pages?: number | null;
  max_depth?: number | null;
  request_delay_ms?: number | null;
  use_sitemap?: boolean | null;
  render_javascript?: JavaScriptRenderMode | null;
  allowed_domains?: string[] | null;
  include_patterns?: string[] | null;
  exclude_patterns?: string[] | null;
}

/** `CrawlSettingsOut` */
export interface CrawlSettingsOut {
  max_pages: number;
  max_depth: number;
  request_timeout_seconds: number;
  max_retries: number;
  request_delay_ms: number;
  use_sitemap: boolean;
  render_javascript: JavaScriptRenderMode;
  allowed_domains: string[];
  include_patterns: string[];
  exclude_patterns: string[];
}

/** `WebsiteResponse` */
export interface Website {
  id: string;
  owner_id: string;
  name: string;
  root_url: string;
  domain: string;
  status: WebsiteStatus;
  page_count: number;
  chunk_count: number;
  contact_count: number;
  cache_version: number;
  is_suspended: boolean;
  suspended_reason: string | null;
  last_indexed_at: string | null;
  last_refresh_requested_at: string | null;
  crawl_config: CrawlSettingsOut;
  created_at: string;
  updated_at: string;
}

/** `WebsiteCreate` */
export interface WebsiteCreate {
  url: string;
  name?: string | null;
  crawl?: CrawlSettingsIn | null;
}

/** `WebsiteUpdate` */
export interface WebsiteUpdate {
  name?: string | null;
  crawl?: CrawlSettingsIn | null;
}

/**
 * One entry of `IndexingJobResponse.error_details`. The schema types entries as free-form
 * objects; the worker currently writes `{ url, stage, error, at }`, so every key is optional.
 */
export type IndexingJobErrorDetail = Record<string, unknown> & {
  url?: unknown;
  stage?: unknown;
  error?: unknown;
  at?: unknown;
};

/** `IndexingJobResponse` */
export interface IndexingJob {
  id: string;
  website_id: string;
  job_type: IndexingJobType;
  status: IndexingJobStatus;
  current_stage: string | null;
  total_pages_discovered: number;
  pages_crawled: number;
  pages_failed: number;
  pages_processed: number;
  pages_unchanged: number;
  chunks_indexed: number;
  error_message: string | null;
  error_details: IndexingJobErrorDetail[];
  attempt_count: number;
  max_attempts: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** `WebsiteCreatedResponse` */
export interface WebsiteCreatedResponse {
  website: Website;
  job: IndexingJob;
}

/** `WebsiteStatusResponse` */
export interface WebsiteStatusResponse {
  website_id: string;
  status: WebsiteStatus;
  page_count: number;
  chunk_count: number;
  last_indexed_at: string | null;
  is_ready: boolean;
  latest_job: IndexingJob | null;
}

/** `RefreshRequest` */
export interface RefreshRequest {
  full_reindex?: boolean;
}

/** `POST /websites/{id}/refresh`: 202 starts a job, 200 returns the job already running. */
export interface RefreshResult {
  job: IndexingJob;
  started: boolean;
}

/** `WebsitePageSummary` */
export interface WebsitePageSummary {
  id: string;
  url: string;
  title: string | null;
  status: PageStatus;
  http_status: number | null;
  depth: number;
  chunk_count: number;
  error_message: string | null;
  last_crawled_at: string | null;
  last_indexed_at: string | null;
}

/** `WebsitePageDetail` */
export interface WebsitePageDetail extends WebsitePageSummary {
  description: string | null;
  headings: string[];
  content: string | null;
  content_hash: string | null;
}

/** `WebsiteContactResponse` */
export interface WebsiteContact {
  id: string;
  contact_type: ContactType;
  value: string;
  label: string | null;
  source_url: string;
  discovered_via: string;
}

/** `StarterQuestionsResponse`: the buttons visitors see when the chat opens, in order. */
export interface StarterQuestions {
  questions: string[];
  /** True until the owner sets their own. */
  is_default: boolean;
}

/** `StarterQuestionsUpdate`: replaces the list. `[]` shows none, `null` restores the defaults. */
export interface StarterQuestionsUpdate {
  questions: string[] | null;
}
