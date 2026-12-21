import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES } from '@/constants/route.constants';

interface ReturnLocation {
  pathname?: unknown;
  search?: unknown;
  hash?: unknown;
}

/**
 * The route the auth guard sent the user away from (`location.state.from`), so that signing in
 * returns there. Falls back to the default landing page. Only same-app paths are accepted.
 */
export function resolveReturnPath(state: unknown): string {
  const from =
    typeof state === 'object' && state !== null
      ? ((state as { from?: ReturnLocation }).from ?? null)
      : null;
  const pathname = typeof from?.pathname === 'string' ? from.pathname : '';
  if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname === ROUTES.LOGIN) {
    return DEFAULT_AUTHENTICATED_ROUTE;
  }
  const search = typeof from?.search === 'string' ? from.search : '';
  const hash = typeof from?.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
}
