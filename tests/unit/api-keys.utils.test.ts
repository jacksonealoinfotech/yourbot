import { describe, expect, it } from 'vitest';

import { normalizeOrigin, toAllowedOrigins } from '@/features/api-keys/schemas/api-key.schemas';
import type { ApiKey } from '@/features/api-keys/types/api-key.types';
import { apiKeyState, maskApiKey, sortApiKeys } from '@/features/api-keys/utils/api-key.utils';

function key(overrides: Partial<ApiKey>): ApiKey {
  return {
    id: 'k',
    website_id: 'w',
    name: 'Key',
    key_prefix: 'wcb_live_abc1234',
    last_four: 'wxyz',
    allowed_origins: [],
    is_active: true,
    revoked_at: null,
    last_used_at: null,
    created_at: '2026-12-21T09:00:00Z',
    updated_at: '2026-12-21T09:00:00Z',
    ...overrides,
  };
}

describe('normalizeOrigin', () => {
  it.each([
    ['https://www.example.com', 'https://www.example.com'],
    ['https://Example.com/', 'https://example.com'],
    ['http://localhost:3000', 'http://localhost:3000'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeOrigin(input)).toBe(expected);
  });

  it.each(['example.com', 'https://example.com/page', 'ftp://example.com', 'https://a.com?x=1'])(
    'rejects %s',
    (input) => {
      expect(normalizeOrigin(input)).toBeNull();
    },
  );

  it('normalises and de-duplicates a list', () => {
    expect(toAllowedOrigins(['https://A.com/', 'https://a.com'])).toEqual(['https://a.com']);
  });
});

describe('key helpers', () => {
  it('masks the key and derives its state', () => {
    expect(maskApiKey(key({}))).toBe('wcb_live_abc1234…wxyz');
    expect(apiKeyState(key({}))).toBe('active');
    expect(apiKeyState(key({ is_active: false }))).toBe('paused');
    expect(apiKeyState(key({ is_active: false, revoked_at: '2026-12-21T10:00:00Z' }))).toBe(
      'revoked',
    );
  });

  it('lists active keys first, then paused, then revoked', () => {
    const sorted = sortApiKeys([
      key({ id: 'revoked', is_active: false, revoked_at: '2026-12-21T10:00:00Z' }),
      key({ id: 'paused', is_active: false }),
      key({ id: 'old', created_at: '2026-12-01T00:00:00Z' }),
      key({ id: 'new', created_at: '2026-12-20T00:00:00Z' }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(['new', 'old', 'paused', 'revoked']);
  });
});
