import { envConfig } from '@/config/env.config';

/**
 * Derives the user realtime socket URL from the REST base URL:
 * `http://host/api/v1` -> `ws://host/api/v1/ws/user`, `https:` -> `wss:`.
 */
export function deriveRealtimeUrl(apiBaseUrl: string): string {
  const url = new URL(apiBaseUrl);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/ws/user`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

export const appConfig = {
  name: envConfig.VITE_APP_NAME,
  version: envConfig.VITE_APP_VERSION,
  environment: envConfig.VITE_APP_ENV,
  isDev: envConfig.VITE_APP_ENV === 'development',
  isProd: envConfig.VITE_APP_ENV === 'production',
  api: {
    baseUrl: envConfig.VITE_API_BASE_URL,
    timeoutMs: envConfig.VITE_API_TIMEOUT_MS,
    realtimeUrl: deriveRealtimeUrl(envConfig.VITE_API_BASE_URL),
  },
  auth: {
    enableRegistration: envConfig.VITE_ENABLE_REGISTRATION,
  },
  features: {
    enableDevtools: envConfig.VITE_ENABLE_DEVTOOLS,
  },
} as const;
