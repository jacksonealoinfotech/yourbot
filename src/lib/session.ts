import { create } from 'axios';

import { appConfig } from '@/config/app.config';
import { normalizeApiError } from '@/utils/error.utils';

export const sessionClient = create({
  baseURL: '/api/v1',
  timeout: appConfig.api.timeoutMs,
  withCredentials: true,
  headers: { 'X-CSRF': '1' },
});
sessionClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    throw normalizeApiError(error);
  },
);

// Only a logout intent is shared. Keep it through a failed logout and reload.
export const logoutKey = 'auth.logoutPending';
export function logoutPending() {
  return localStorage.getItem(logoutKey) !== null;
}

let queue = Promise.resolve();
export async function withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  if ('locks' in navigator) return navigator.locks.request('auth.session', operation);
  const result = queue.then(operation);
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
