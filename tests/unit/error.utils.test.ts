import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  createApiError,
  createApiErrorFromResponse,
  getErrorRequestIdLabel,
  isApiError,
  normalizeApiError,
  normalizeFieldPath,
} from '@/utils/error.utils';

function axiosErrorWith(status: number, data: unknown, headers: Record<string, string> = {}) {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    headers: new AxiosHeaders(headers),
    config: { headers: new AxiosHeaders() },
    data,
  });
}

describe('error.utils', () => {
  it('returns an existing ApiError untouched', () => {
    const original = createApiError({ message: 'Bad input', status: 400, code: 'BAD_INPUT' });

    expect(isApiError(original)).toBe(true);
    expect(normalizeApiError(original)).toBe(original);
  });

  it('reads code, message and request_id from the backend envelope', () => {
    const normalized = normalizeApiError(
      axiosErrorWith(409, {
        error: {
          code: 'RESOURCE_CONFLICT',
          message: 'This website was already added.',
          details: null,
          request_id: 'req-abc',
        },
      }),
    );

    expect(normalized).toMatchObject({
      status: 409,
      code: 'RESOURCE_CONFLICT',
      message: 'This website was already added.',
      requestId: 'req-abc',
    });
    expect(getErrorRequestIdLabel(normalized)).toBe('Request ID: req-abc');
  });

  it('maps VALIDATION_ERROR details onto normalized field paths', () => {
    const normalized = normalizeApiError(
      axiosErrorWith(422, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: [
            { field: 'body.url', message: 'String should have at least 4 characters' },
            { field: 'body.crawl.max_depth', message: 'Input should be less than or equal to 10' },
            { field: 'body.crawl.allowed_domains.2', message: 'Invalid domain' },
          ],
          request_id: 'req-1',
        },
      }),
    );

    expect(normalized.fieldErrors).toEqual({
      url: ['String should have at least 4 characters'],
      'crawl.max_depth': ['Input should be less than or equal to 10'],
      'crawl.allowed_domains': ['Invalid domain'],
    });
  });

  it('reads the cooldown from details.retry_after_seconds', () => {
    const normalized = createApiErrorFromResponse(429, {
      error: {
        code: 'QUOTA_EXCEEDED',
        message: 'Please wait before refreshing again.',
        details: { retry_after_seconds: 42.4 },
        request_id: null,
      },
    });

    expect(normalized.code).toBe('QUOTA_EXCEEDED');
    expect(normalized.retryAfterSeconds).toBe(43);
  });

  it('falls back to a readable Retry-After header', () => {
    const normalized = normalizeApiError(
      axiosErrorWith(
        429,
        { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Slow down', details: null } },
        { 'retry-after': '30' },
      ),
    );

    expect(normalized.retryAfterSeconds).toBe(30);
  });

  it('hides internal 5xx messages but keeps the request id for support', () => {
    const normalized = normalizeApiError(
      axiosErrorWith(500, {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'SQL syntax error near SELECT',
          details: { trace: 'x' },
          request_id: 'req-500',
        },
      }),
    );

    expect(normalized.status).toBe(500);
    expect(normalized.message).not.toContain('SQL');
    expect(normalized.details).toBeUndefined();
    expect(normalized.requestId).toBe('req-500');
  });

  it('shows the owner-facing message of a 502 from a dependency, and masks other 502s', () => {
    const outage = createApiErrorFromResponse(502, {
      error: {
        code: 'EXTERNAL_SERVICE_ERROR',
        message: 'Search index: Could not remove this data right now. Please try again.',
        details: { internal: 'x' },
        request_id: 'req-502',
      },
    });
    expect(outage.message).toBe(
      'Search index: Could not remove this data right now. Please try again.',
    );
    expect(outage.details).toBeUndefined();
    expect(outage.requestId).toBe('req-502');

    const proxy = createApiErrorFromResponse(502, {
      error: {
        code: 'HTTP_502',
        message: 'upstream connect error',
        details: null,
        request_id: null,
      },
    });
    expect(proxy.message).not.toContain('upstream');
    const gateway = createApiErrorFromResponse(503, {
      error: {
        code: 'EXTERNAL_SERVICE_ERROR',
        message: 'Redis: down',
        details: null,
        request_id: null,
      },
    });
    expect(gateway.message).not.toContain('Redis');
  });

  it('normalizes network errors safely', () => {
    const normalized = normalizeApiError(new AxiosError('Network Error', 'ERR_NETWORK'));

    expect(normalized.isNetworkError).toBe(true);
    expect(normalized.status).toBe(0);
    expect(normalized.code).toBe('NETWORK_ERROR');
  });

  it('normalizes field paths', () => {
    expect(normalizeFieldPath('body.email')).toBe('email');
    expect(normalizeFieldPath('query.page_size')).toBe('page_size');
    expect(normalizeFieldPath('body.crawl.include_patterns.0')).toBe('crawl.include_patterns');
    expect(normalizeFieldPath('name')).toBe('name');
  });
});
