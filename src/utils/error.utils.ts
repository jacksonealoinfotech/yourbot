import { isAxiosError } from 'axios';

import { API_ERROR_CODES, API_HEADERS, HTTP_STATUS } from '@/constants/api.constants';
import type { ApiError, FieldErrorMap } from '@/types/api.types';

const DEFAULT_ERROR_MESSAGES: Record<number, string> = {
  [HTTP_STATUS.BAD_REQUEST]: 'The request could not be processed. Please review your input.',
  [HTTP_STATUS.UNAUTHORIZED]: 'Your session has expired. Please sign in again.',
  [HTTP_STATUS.FORBIDDEN]: 'You do not have permission to perform this action.',
  [HTTP_STATUS.NOT_FOUND]: 'The requested resource could not be found.',
  [HTTP_STATUS.CONFLICT]: 'This conflicts with the current state. Refresh and try again.',
  [HTTP_STATUS.UNPROCESSABLE_ENTITY]: 'Validation failed. Please check the highlighted fields.',
  [HTTP_STATUS.TOO_MANY_REQUESTS]: 'Too many requests. Please wait a moment and try again.',
  [HTTP_STATUS.INTERNAL_SERVER_ERROR]: 'A server error occurred. Please try again shortly.',
};

/** Request locations FastAPI prefixes to validation error paths. */
const LOCATION_SEGMENTS = new Set(['body', 'query', 'path', 'header']);

interface ApiErrorParams {
  message: string;
  status: number;
  code: string;
  fieldErrors?: FieldErrorMap;
  details?: unknown;
  requestId?: string;
  retryAfterSeconds?: number;
  isNetworkError?: boolean;
}

export class AppApiError extends Error implements ApiError {
  override readonly name = 'ApiError' as const;
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrorMap;
  readonly details?: unknown;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly isNetworkError: boolean;

  constructor(params: ApiErrorParams) {
    super(params.message);
    this.status = params.status;
    this.code = params.code;
    this.fieldErrors = params.fieldErrors;
    this.details = params.details;
    this.requestId = params.requestId;
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.isNetworkError = params.isNetworkError ?? false;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof AppApiError || (error instanceof Error && error.name === 'ApiError');
}

export function createApiError(params: ApiErrorParams): AppApiError {
  return new AppApiError(params);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** `body.crawl.allowed_domains.0` -> `crawl.allowed_domains`. */
export function normalizeFieldPath(field: string): string {
  const segments = field.split('.').filter((segment) => segment.length > 0);
  if (segments.length > 1 && LOCATION_SEGMENTS.has(segments[0] ?? '')) {
    segments.shift();
  }
  while (segments.length > 1 && /^\d+$/.test(segments[segments.length - 1] ?? '')) {
    segments.pop();
  }
  return segments.join('.');
}

/** Converts `error.details` (`[{ field, message }]`) into a field map. */
export function parseValidationDetails(details: unknown): FieldErrorMap | undefined {
  if (!Array.isArray(details)) {
    return undefined;
  }
  const normalized: FieldErrorMap = {};
  for (const item of details) {
    const record = asRecord(item);
    if (!record) {
      continue;
    }
    const { field, message } = record;
    if (typeof field !== 'string' || typeof message !== 'string') {
      continue;
    }
    const key = normalizeFieldPath(field);
    (normalized[key] ??= []).push(message);
  }
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function parseSeconds(value: unknown): number | undefined {
  const seconds = typeof value === 'string' ? Number(value) : value;
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0
    ? Math.ceil(seconds)
    : undefined;
}

/**
 * Reads the wait time from `details.retry_after_seconds` (refresh cooldown) or the `Retry-After`
 * header (rate limits). The header is only readable when the backend exposes it via CORS.
 */
export function parseRetryAfterSeconds(
  details: unknown,
  retryAfterHeader: unknown,
): number | undefined {
  return parseSeconds(asRecord(details)?.retry_after_seconds) ?? parseSeconds(retryAfterHeader);
}

function headerValue(headers: unknown, name: string): unknown {
  const record = asRecord(headers);
  if (!record) {
    return undefined;
  }
  const getter = record.get;
  if (typeof getter === 'function') {
    return (getter as (key: string) => unknown).call(headers, name);
  }
  return record[name];
}

/** Builds an ApiError from an HTTP status and a parsed error body (axios and `fetch` share this). */
export function createApiErrorFromResponse(
  status: number,
  body: unknown,
  headers?: { retryAfter?: unknown; requestId?: unknown },
): ApiError {
  const envelope = asRecord(asRecord(body)?.error) ?? {};
  const isServerError = status >= 500;
  const code = typeof envelope.code === 'string' ? envelope.code : `HTTP_${status}`;

  const rawMessage = typeof envelope.message === 'string' ? envelope.message.trim() : '';
  // A 502 from a dependency (`"Search index: Could not …"`) is written for the owner: it names
  // the failing part and carries no internals, so it is shown. Every other 5xx stays masked.
  const isOwnerFacingOutage =
    status === HTTP_STATUS.BAD_GATEWAY &&
    code === API_ERROR_CODES.EXTERNAL_SERVICE_ERROR &&
    rawMessage !== '';
  const safeMessage = isOwnerFacingOutage
    ? rawMessage
    : isServerError
      ? (DEFAULT_ERROR_MESSAGES[HTTP_STATUS.INTERNAL_SERVER_ERROR] ??
        'A server error occurred. Please try again shortly.')
      : rawMessage || DEFAULT_ERROR_MESSAGES[status] || 'An unexpected error occurred.';

  const requestId =
    typeof envelope.request_id === 'string'
      ? envelope.request_id
      : typeof headers?.requestId === 'string'
        ? headers.requestId
        : undefined;

  return createApiError({
    message: safeMessage,
    status,
    code,
    fieldErrors: isServerError ? undefined : parseValidationDetails(envelope.details),
    details: isServerError ? undefined : envelope.details,
    requestId,
    retryAfterSeconds: parseRetryAfterSeconds(envelope.details, headers?.retryAfter),
    isNetworkError: false,
  });
}

/**
 * Converts unknown thrown errors (Axios, network, runtime) into a safe, normalized ApiError.
 * Avoids exposing internal stack traces or raw backend internals on 5xx errors.
 */
export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (isAxiosError(error)) {
    if (!error.response) {
      const isTimeout = error.code === 'ECONNABORTED';
      return createApiError({
        message: isTimeout
          ? 'The request timed out. Please check your connection and retry.'
          : 'Unable to reach the server. Please verify your network connection.',
        status: 0,
        code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
        isNetworkError: true,
      });
    }

    return createApiErrorFromResponse(error.response.status, error.response.data, {
      retryAfter: headerValue(error.response.headers, API_HEADERS.RETRY_AFTER),
      requestId: headerValue(error.response.headers, API_HEADERS.REQUEST_ID),
    });
  }

  if (error instanceof Error) {
    return createApiError({
      message: 'An unexpected application error occurred.',
      status: 0,
      code: 'UNKNOWN_ERROR',
      isNetworkError: false,
    });
  }

  return createApiError({
    message: 'An unexpected error occurred.',
    status: 0,
    code: 'UNKNOWN_ERROR',
    isNetworkError: false,
  });
}

export function getSafeErrorMessage(error: unknown): string {
  return normalizeApiError(error).message;
}

/** Support line for toasts and dialogs, e.g. `Request ID: 3f2a…`. */
export function getErrorRequestIdLabel(error: unknown): string | undefined {
  const { requestId } = normalizeApiError(error);
  return requestId ? `Request ID: ${requestId}` : undefined;
}
