/**
 * Shared transport types. Field names match `docs/backend/openapi.json` exactly (snake_case);
 * the backend returns resources directly, without a `{ data }` wrapper.
 */

/** `PaginationMeta` */
export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

/** `PaginatedResponse_*_` */
export interface PaginatedResponse<TItem> {
  items: TItem[];
  meta: PaginationMeta;
}

/** Query parameters accepted by every paginated endpoint. */
export interface PaginationParams {
  page?: number;
  page_size?: number;
}

/** `MessageResponse` */
export interface MessageResponse {
  message: string;
}

/** One entry of `error.details` when `error.code` is `VALIDATION_ERROR`. */
export interface ValidationErrorDetail {
  field: string;
  message: string;
  type?: string;
}

/** Body of every non-2xx response. */
export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details: unknown;
    request_id: string | null;
  };
}

/**
 * Field errors keyed by the request path without its location prefix and list indexes:
 * `body.crawl.allowed_domains.0` becomes `crawl.allowed_domains`.
 */
export type FieldErrorMap = Record<string, string[]>;

export interface ApiError extends Error {
  name: 'ApiError';
  status: number;
  code: string;
  fieldErrors?: FieldErrorMap;
  /** Raw `error.details` from the envelope. */
  details?: unknown;
  /** `error.request_id`, shown to the user for support. */
  requestId?: string;
  /** Seconds to wait, from `details.retry_after_seconds` or a readable `Retry-After` header. */
  retryAfterSeconds?: number;
  isNetworkError: boolean;
}
