import { describe, expect, it } from 'vitest';

import { DEFAULT_AUTHENTICATED_ROUTE } from '@/constants/route.constants';
import { resolveReturnPath } from '@/utils/navigation.utils';

describe('resolveReturnPath', () => {
  it('returns to the original route, including query and hash', () => {
    expect(
      resolveReturnPath({ from: { pathname: '/websites/1', search: '?tab=pages', hash: '#x' } }),
    ).toBe('/websites/1?tab=pages#x');
  });

  it('falls back to the default page without usable state', () => {
    expect(resolveReturnPath(null)).toBe(DEFAULT_AUTHENTICATED_ROUTE);
    expect(resolveReturnPath({ from: { pathname: '/login' } })).toBe(DEFAULT_AUTHENTICATED_ROUTE);
  });

  it('refuses paths that would leave the app', () => {
    expect(resolveReturnPath({ from: { pathname: '//evil.example/x' } })).toBe(
      DEFAULT_AUTHENTICATED_ROUTE,
    );
    expect(resolveReturnPath({ from: { pathname: 'https://evil.example' } })).toBe(
      DEFAULT_AUTHENTICATED_ROUTE,
    );
  });
});
