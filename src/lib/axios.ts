import {
  type AxiosError,
  type AxiosInstance,
  create as createAxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

import { appConfig } from '@/config/app.config';
import { API_ENDPOINTS, API_HEADERS, HTTP_STATUS } from '@/constants/api.constants';
import { tokenService } from '@/services/token.service';
import type { RefreshTokenRequest, TokenResponse } from '@/types';
import { createApiError, normalizeApiError } from '@/utils/error.utils';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  hasRetried?: boolean;
}

/** Why the session ended without the user signing out. */
export type SessionEndReason = 'expired' | 'account_disabled';

type SessionExpiredCallback = (reason: SessionEndReason) => void;

let onSessionExpiredCallback: SessionExpiredCallback | null = null;

export function registerSessionExpiredHandler(callback: SessionExpiredCallback): () => void {
  onSessionExpiredCallback = callback;
  return () => {
    if (onSessionExpiredCallback === callback) {
      onSessionExpiredCallback = null;
    }
  };
}

const baseRequestConfig = {
  baseURL: appConfig.api.baseUrl,
  timeout: appConfig.api.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
};

/**
 * Isolated refresh client without interceptors to prevent infinite 401 loops.
 */
const refreshClient = createAxiosInstance(baseRequestConfig);

/** Endpoints that never carry a bearer token. */
const PUBLIC_AUTH_ENDPOINTS: readonly string[] = [
  API_ENDPOINTS.AUTH.LOGIN,
  API_ENDPOINTS.AUTH.REGISTER,
  API_ENDPOINTS.AUTH.REFRESH,
  API_ENDPOINTS.AUTH.LOGOUT,
];

/**
 * Endpoints whose 401 is a business answer, not an expired session (for example a wrong
 * current password), so they must not trigger a refresh-and-retry.
 */
const NO_REFRESH_RETRY_ENDPOINTS: readonly string[] = [
  ...PUBLIC_AUTH_ENDPOINTS,
  API_ENDPOINTS.AUTH.CHANGE_PASSWORD,
];

function matchesEndpoint(url: string | undefined, endpoints: readonly string[]): boolean {
  if (!url) {
    return false;
  }
  return endpoints.some((endpoint) => url.includes(endpoint));
}

/** Ends the session (tokens and app state) and lets the app tell the user why. */
export function endSession(reason: SessionEndReason): void {
  tokenService.clearTokens();
  onSessionExpiredCallback?.(reason);
}

function expireSession(): void {
  endSession('expired');
}

async function performRefresh(): Promise<string> {
  const refreshToken = tokenService.getRefreshToken();
  if (!refreshToken) {
    throw createApiError({
      message: 'Your session has expired. Please sign in again.',
      status: HTTP_STATUS.UNAUTHORIZED,
      code: 'SESSION_EXPIRED',
    });
  }

  try {
    const payload: RefreshTokenRequest = { refresh_token: refreshToken };
    const response = await refreshClient.post<TokenResponse>(API_ENDPOINTS.AUTH.REFRESH, payload);
    // Refresh tokens rotate: always keep the newest pair.
    tokenService.setTokens(response.data);
    return response.data.access_token;
  } catch (error: unknown) {
    const apiError = normalizeApiError(error);
    // A rejected refresh token ends the session. Network failures keep it, so a retry can recover.
    if (!apiError.isNetworkError && apiError.status < HTTP_STATUS.INTERNAL_SERVER_ERROR) {
      expireSession();
    }
    throw apiError;
  }
}

let inFlightRefresh: Promise<string> | null = null;

/**
 * Single-flight refresh: concurrent callers share one `/auth/refresh` request, because presenting
 * an already-rotated refresh token revokes the whole session family.
 */
export function refreshAccessToken(): Promise<string> {
  inFlightRefresh ??= performRefresh().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
}

/**
 * A usable access token, refreshed first when it is missing or about to expire.
 * Resolves to `null` when there is no session. Shared by axios, the SSE client and the socket.
 */
export async function getValidAccessToken(): Promise<string | null> {
  if (!tokenService.hasSession()) {
    return tokenService.getAccessToken();
  }
  if (tokenService.needsRefresh()) {
    return refreshAccessToken();
  }
  return tokenService.getAccessToken();
}

/** Header that makes a create request safe to repeat (double clicks, retries). */
export function idempotencyHeaders(): Record<string, string> {
  return { [API_HEADERS.IDEMPOTENCY_KEY]: crypto.randomUUID() };
}

export const apiClient: AxiosInstance = createAxiosInstance(baseRequestConfig);

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (!matchesEndpoint(config.url, PUBLIC_AUTH_ENDPOINTS)) {
    const token = await getValidAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    if (
      status === HTTP_STATUS.UNAUTHORIZED &&
      originalRequest &&
      !originalRequest.hasRetried &&
      !matchesEndpoint(originalRequest.url, NO_REFRESH_RETRY_ENDPOINTS) &&
      tokenService.hasSession()
    ) {
      originalRequest.hasRetried = true;

      try {
        // If another request already rotated the token, retry with it instead of refreshing again.
        const currentToken = tokenService.getAccessToken();
        const sentAuthorization: unknown = originalRequest.headers.Authorization;
        const token =
          currentToken && sentAuthorization !== `Bearer ${currentToken}`
            ? currentToken
            : await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return await apiClient(originalRequest);
      } catch (retryError: unknown) {
        throw normalizeApiError(retryError);
      }
    }

    throw normalizeApiError(error);
  },
);
