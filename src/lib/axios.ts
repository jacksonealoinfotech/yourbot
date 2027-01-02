import {
  type AxiosError,
  type AxiosInstance,
  create as createAxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

import { appConfig } from '@/config/app.config';
import { API_ENDPOINTS, API_HEADERS, HTTP_STATUS } from '@/constants/api.constants';
import { logoutPending, sessionClient, withSessionLock } from '@/lib/session';
import { tokenService } from '@/services/token.service';
import type { TokenResponse } from '@/types';
import { createApiError, normalizeApiError } from '@/utils/error.utils';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  hasRetried?: boolean;
  generation?: number;
}

/** Why the session ended without the user signing out. */
export type SessionEndReason = 'expired' | 'account_disabled' | 'logout';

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

function isPublic(url?: string) {
  return url === API_ENDPOINTS.AUTH.OTP_REQUEST;
}

/** Ends the session (tokens and app state) and lets the app tell the user why. */
export function endSession(reason: SessionEndReason): void {
  tokenService.clearTokens();
  onSessionExpiredCallback?.(reason);
}

let inFlightRefresh: Promise<string> | null = null;
let failure: { generation: number; error: ReturnType<typeof normalizeApiError> } | undefined;

export function retryRefresh() {
  failure = undefined;
  return refreshAccessToken();
}

export function refreshAccessToken(): Promise<string> {
  const generation = tokenService.generation;
  if (failure?.generation === generation) return Promise.reject(failure.error);
  const checkActive = () => {
    if (generation !== tokenService.generation || logoutPending()) {
      throw createApiError({ status: 401, code: 'SESSION_ENDED', message: 'Signed out.' });
    }
  };
  inFlightRefresh ??= withSessionLock(async () => {
    checkActive();
    try {
      const { data } = await sessionClient.post<TokenResponse>(API_ENDPOINTS.AUTH.REFRESH);
      checkActive();
      if (!data.access_token || !Number.isFinite(data.expires_in))
        throw new Error('Invalid session response');
      tokenService.setTokens(data);
      return data.access_token;
    } catch (error) {
      const apiError = normalizeApiError(error);
      if (generation === tokenService.generation) {
        if (apiError.status === 401) endSession('expired');
        else {
          // Query retries and socket reconnects must never replay a failed rotation.
          failure = { generation, error: apiError };
          if (tokenService.hasSession())
            window.dispatchEvent(new CustomEvent('session-refresh-failed', { detail: apiError }));
        }
      }
      throw apiError;
    }
  }).finally(() => {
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
  if (!isPublic(config.url)) {
    const request = config as RetryableRequestConfig;
    request.generation ??= tokenService.generation;
    const token = request.hasRetried ? tokenService.getAccessToken() : await getValidAccessToken();
    if (request.generation !== tokenService.generation)
      throw createApiError({ status: 401, code: 'SESSION_ENDED', message: 'Signed out.' });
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
      originalRequest.generation === tokenService.generation &&
      !isPublic(originalRequest.url) &&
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
