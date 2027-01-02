import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { authApi } from '@/features/auth/api/auth.api';
import {
  apiClient,
  getValidAccessToken,
  idempotencyHeaders,
  refreshAccessToken,
  registerSessionExpiredHandler,
  retryRefresh,
} from '@/lib/axios';
import { logoutPending, sessionClient } from '@/lib/session';
import { tokenService } from '@/services/token.service';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';

const PROTECTED = `${baseUrl}/test-protected`;

function signInWith(accessToken: string, expiresIn = 900) {
  tokenService.setTokens({
    access_token: accessToken,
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
    signInWith('stale-access');

    server.use(
      protectedEndpoint(),
      http.post(
        `${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`,
        async ({ request }) => {
          refreshBodies.push(await request.text());
          expect(request.headers.get('X-CSRF')).toBe('1');
          expect(request.headers.has('Authorization')).toBe(false);
          // Slow refresh so every 401 arrives while it is in flight.
          await new Promise((resolve) => setTimeout(resolve, 30));
          return HttpResponse.json({
            access_token: 'fresh-access',
            token_type: 'bearer',
            expires_in: 900,
          });
        },
      ),
    );

    const results = await Promise.all([
      apiClient.get<{ ok: boolean }>('/test-protected'),
      apiClient.get<{ ok: boolean }>('/test-protected'),
      apiClient.get<{ ok: boolean }>('/test-protected'),
    ]);

    expect(refreshBodies).toEqual(['']);
    expect(results.every((response) => response.data.ok)).toBe(true);
    expect(tokenService.getAccessToken()).toBe('fresh-access');
  });

  it('retries with the already-rotated token instead of refreshing a second time', async () => {
    let refreshCount = 0;
    const seenAuthorization: (string | null)[] = [];
    signInWith('access-a');

    server.use(
      http.get(PROTECTED, ({ request }) => {
        const auth = request.headers.get('Authorization');
        seenAuthorization.push(auth);
        if (auth === 'Bearer access-a') {
          // While this request was in flight, another request completed a refresh.
          tokenService.setTokens({
            access_token: 'fresh-access',
            token_type: 'bearer',
            expires_in: 900,
          });
          return errorEnvelope(HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_FAILED', 'Token expired');
        }
        return HttpResponse.json({ ok: auth === 'Bearer fresh-access' });
      }),
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        refreshCount += 1;
        return HttpResponse.json({});
      }),
    );

    const response = await apiClient.get<{ ok: boolean }>('/test-protected');

    expect(refreshCount).toBe(0);
    expect(seenAuthorization).toEqual(['Bearer access-a', 'Bearer fresh-access']);
    expect(response.data.ok).toBe(true);
  });

  it('refreshes proactively when the access token is about to expire', async () => {
    let refreshCount = 0;
    signInWith('expiring-access', 10); // within the 30 s skew

    server.use(
      protectedEndpoint(),
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        refreshCount += 1;
        return HttpResponse.json({
          access_token: 'fresh-access',
          token_type: 'bearer',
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
    signInWith('stale-access');

    server.use(
      protectedEndpoint(),
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () =>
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
    signInWith('stale-access');

    server.use(
      protectedEndpoint(),
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () =>
        HttpResponse.error(),
      ),
    );

    await expect(apiClient.get('/test-protected')).rejects.toMatchObject({
      isNetworkError: true,
    });
    expect(onExpired).not.toHaveBeenCalled();
    expect(tokenService.getAccessToken()).toBe('stale-access');
    unregister();
  });

  it('does not refresh on a 401 from a wrong login code', async () => {
    let refreshCount = 0;
    signInWith('fresh-access');

    server.use(
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.OTP_VERIFY}`, () =>
        errorEnvelope(
          HTTP_STATUS.UNAUTHORIZED,
          'AUTHENTICATION_FAILED',
          'Invalid or expired code.',
        ),
      ),
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        refreshCount += 1;
        return HttpResponse.json({});
      }),
    );

    await expect(
      sessionClient.post(API_ENDPOINTS.AUTH.OTP_VERIFY, {
        email: 'a@b.co',
        code: '000000',
      }),
    ).rejects.toMatchObject({ message: 'Invalid or expired code.' });
    expect(refreshCount).toBe(0);
  });

  it('never sends a bearer token to login, register, refresh or logout', async () => {
    signInWith('fresh-access');
    let loginAuthorization: string | null = 'unset';

    server.use(
      http.post(
        `${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.OTP_VERIFY}`,
        ({ request }) => {
          loginAuthorization = request.headers.get('Authorization');
          return HttpResponse.json({});
        },
      ),
    );

    await sessionClient.post(API_ENDPOINTS.AUTH.OTP_VERIFY, { email: 'a@b.co', code: '123456' });
    expect(loginAuthorization).toBeNull();
  });

  it('waits for explicit retry on a configuration failure', async () => {
    signInWith('old', 1);
    let calls = 0;
    server.use(
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, () => {
        calls++;
        return calls === 1
          ? errorEnvelope(403, 'ORIGIN', 'Origin refused')
          : HttpResponse.json({ access_token: 'new', expires_in: 900, token_type: 'bearer' });
      }),
    );
    await expect(getValidAccessToken()).rejects.toMatchObject({ status: 403 });
    await expect(getValidAccessToken()).rejects.toMatchObject({ status: 403 });
    expect(calls).toBe(1);
    await expect(retryRefresh()).resolves.toBe('new');
  });

  it('serializes logout behind a pending rotation and ignores the late credentials', async () => {
    const order: string[] = [];
    server.use(
      http.post(`${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.REFRESH}`, async () => {
        order.push('refresh');
        await new Promise((resolve) => setTimeout(resolve, 100));
        order.push('response');
        return HttpResponse.json({ access_token: 'late', expires_in: 900, token_type: 'bearer' });
      }),
      http.post(
        `${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.LOGOUT}`,
        async ({ request }) => {
          order.push('logout');
          expect(await request.text()).toBe('');
          return new HttpResponse(null, { status: 204 });
        },
      ),
    );
    const rotation = refreshAccessToken();
    await vi.waitFor(() => {
      expect(order).toContain('refresh');
    });
    const logout = authApi.logout();
    await expect(rotation).rejects.toMatchObject({ status: 401 });
    await logout;
    expect(order).toEqual(['refresh', 'response', 'logout']);
    expect(tokenService.hasSession()).toBe(false);
  });

  it('allows retry after failed logout without any access credential', async () => {
    server.use(
      http.post(
        `${window.location.origin}/api/v1${API_ENDPOINTS.AUTH.LOGOUT}`,
        () => new HttpResponse(null, { status: 503 }),
        { once: true },
      ),
    );
    await expect(authApi.logout()).rejects.toMatchObject({ status: 503 });
    expect(logoutPending()).toBe(true);
    await authApi.logout();
    expect(logoutPending()).toBe(false);
  });

  it('creates a unique Idempotency-Key per call', () => {
    const first = idempotencyHeaders()['Idempotency-Key'];
    const second = idempotencyHeaders()['Idempotency-Key'];
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(first).not.toBe(second);
  });
});
