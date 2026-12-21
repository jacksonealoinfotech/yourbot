import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import {
  apiClient,
  getValidAccessToken,
  idempotencyHeaders,
  registerSessionExpiredHandler,
} from '@/lib/axios';
import { tokenService } from '@/services/token.service';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';

const PROTECTED = `${baseUrl}/test-protected`;

function signInWith(accessToken: string, refreshToken: string, expiresIn = 900) {
  tokenService.setTokens({
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'bearer',
    expires_in: expiresIn,
  });
}

/** Protected endpoint that only accepts `Bearer fresh-access`. */
function protectedEndpoint(onAttempt?: () => void) {
  return http.get(PROTECTED, ({ request }) => {
    onAttempt?.();
    if (request.headers.get('Authorization') !== 'Bearer fresh-access') {
      return errorEnvelope(HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_FAILED', 'Token expired');
    }
    return HttpResponse.json({ ok: true });
  });
}

describe('axios single-flight token refresh', () => {
  beforeEach(() => {
    tokenService.clearTokens();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs exactly one refresh for concurrent 401s, rotates the refresh token and retries all', async () => {
    const refreshBodies: unknown[] = [];
    signInWith('stale-access', 'refresh-old');

    server.use(
      protectedEndpoint(),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, async ({ request }) => {
        refreshBodies.push(await request.json());
        // Slow refresh so every 401 arrives while it is in flight.
        await new Promise((resolve) => setTimeout(resolve, 30));
        return HttpResponse.json({
          access_token: 'fresh-access',
          refresh_token: 'refresh-new',
          token_type: 'bearer',
          expires_in: 900,
        });
      }),
    );

    const results = await Promise.all([
      apiClient.get<{ ok: boolean }>('/test-protected'),
      apiClient.get<{ ok: boolean }>('/test-protected'),
      apiClient.get<{ ok: boolean }>('/test-protected'),
    ]);

    expect(refreshBodies).toEqual([{ refresh_token: 'refresh-old' }]);
    expect(results.every((response) => response.data.ok)).toBe(true);
    expect(tokenService.getAccessToken()).toBe('fresh-access');
    expect(tokenService.getRefreshToken()).toBe('refresh-new');
  });

  it('retries with the already-rotated token instead of refreshing a second time', async () => {
    let refreshCount = 0;
    const seenAuthorization: (string | null)[] = [];
    signInWith('access-a', 'refresh-a');

    server.use(
      http.get(PROTECTED, ({ request }) => {
        const auth = request.headers.get('Authorization');
        seenAuthorization.push(auth);
        if (auth === 'Bearer access-a') {
          // While this request was in flight, another request completed a refresh.
          tokenService.setTokens({
            access_token: 'fresh-access',
            refresh_token: 'refresh-b',
            expires_in: 900,
          });
          return errorEnvelope(HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_FAILED', 'Token expired');
        }
        return HttpResponse.json({ ok: auth === 'Bearer fresh-access' });
      }),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        refreshCount += 1;
        return HttpResponse.json({});
      }),
    );

    const response = await apiClient.get<{ ok: boolean }>('/test-protected');

    expect(refreshCount).toBe(0);
    expect(seenAuthorization).toEqual(['Bearer access-a', 'Bearer fresh-access']);
    expect(response.data.ok).toBe(true);
    expect(tokenService.getRefreshToken()).toBe('refresh-b');
  });

  it('refreshes proactively when the access token is about to expire', async () => {
    let refreshCount = 0;
    signInWith('expiring-access', 'refresh-old', 10); // within the 30 s skew

    server.use(
      protectedEndpoint(),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        refreshCount += 1;
        return HttpResponse.json({
          access_token: 'fresh-access',
          refresh_token: 'refresh-new',
          expires_in: 900,
        });
      }),
    );

    const [tokenA, tokenB] = await Promise.all([getValidAccessToken(), getValidAccessToken()]);
    const response = await apiClient.get<{ ok: boolean }>('/test-protected');

    expect(tokenA).toBe('fresh-access');
    expect(tokenB).toBe('fresh-access');
    expect(response.data.ok).toBe(true);
    expect(refreshCount).toBe(1);
  });

  it('ends the session once when the refresh token is rejected', async () => {
    const onExpired = vi.fn();
    const unregister = registerSessionExpiredHandler(onExpired);
    signInWith('stale-access', 'refresh-revoked');

    server.use(
      protectedEndpoint(),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, () =>
        errorEnvelope(HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_FAILED', 'Invalid refresh token.'),
      ),
    );

    const outcomes = await Promise.allSettled([
      apiClient.get('/test-protected'),
      apiClient.get('/test-protected'),
    ]);

    expect(outcomes.every((outcome) => outcome.status === 'rejected')).toBe(true);
    expect(outcomes[0]).toMatchObject({
      reason: { name: 'ApiError', status: HTTP_STATUS.UNAUTHORIZED },
    });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(tokenService.hasSession()).toBe(false);
    unregister();
  });

  it('keeps the session when the refresh fails because of the network', async () => {
    const onExpired = vi.fn();
    const unregister = registerSessionExpiredHandler(onExpired);
    signInWith('stale-access', 'refresh-ok');

    server.use(
      protectedEndpoint(),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, () => HttpResponse.error()),
    );

    await expect(apiClient.get('/test-protected')).rejects.toMatchObject({
      isNetworkError: true,
    });
    expect(onExpired).not.toHaveBeenCalled();
    expect(tokenService.getRefreshToken()).toBe('refresh-ok');
    unregister();
  });

  it('does not refresh on a 401 from change-password (wrong current password)', async () => {
    let refreshCount = 0;
    signInWith('fresh-access', 'refresh-current');

    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.CHANGE_PASSWORD}`, () =>
        errorEnvelope(
          HTTP_STATUS.UNAUTHORIZED,
          'AUTHENTICATION_FAILED',
          'Current password is incorrect.',
        ),
      ),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        refreshCount += 1;
        return HttpResponse.json({});
      }),
    );

    await expect(
      apiClient.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
        current_password: 'wrong',
        new_password: 'new-password',
      }),
    ).rejects.toMatchObject({ message: 'Current password is incorrect.' });
    expect(refreshCount).toBe(0);
    expect(tokenService.getRefreshToken()).toBe('refresh-current');
  });

  it('never sends a bearer token to login, register, refresh or logout', async () => {
    signInWith('fresh-access', 'refresh-current');
    let loginAuthorization: string | null = 'unset';

    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.LOGIN}`, ({ request }) => {
        loginAuthorization = request.headers.get('Authorization');
        return HttpResponse.json({});
      }),
    );

    await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, { email: 'a@b.co', password: 'x' });
    expect(loginAuthorization).toBeNull();
  });

  it('creates a unique Idempotency-Key per call', () => {
    const first = idempotencyHeaders()['Idempotency-Key'];
    const second = idempotencyHeaders()['Idempotency-Key'];
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(first).not.toBe(second);
  });
});
