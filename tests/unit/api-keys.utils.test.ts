import { describe, expect, it } from 'vitest';

import { normalizeOrigin, toAllowedOrigins } from '@/features/api-keys/schemas/api-key.schemas';
import type { ApiKey } from '@/features/api-keys/types/api-key.types';
import {
  apiKeyState,
  customizeEmbedSnippet,
  maskApiKey,
  sortApiKeys,
} from '@/features/api-keys/utils/api-key.utils';

const SNIPPET =
  '<script src="http://localhost:8000/widget.js" data-api-key="wcb_live_secret" defer></script>';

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

describe('customizeEmbedSnippet', () => {
  it('leaves the snippet unchanged with the defaults', () => {
    expect(
      customizeEmbedSnippet(SNIPPET, { title: ' ', color: '#2563EB', position: 'right' }),
    ).toBe(SNIPPET);
  });

  it('adds the attributes before defer', () => {
    expect(
      customizeEmbedSnippet(SNIPPET, { title: 'Help', color: '#0f766e', position: 'left' }),
    ).toBe(
      '<script src="http://localhost:8000/widget.js" data-api-key="wcb_live_secret" data-title="Help" data-color="#0f766e" data-position="left" defer></script>',
    );
  });

  it('escapes the title so it cannot break out of the attribute', () => {
    const result = customizeEmbedSnippet(SNIPPET, {
      title: '"><img src=x onerror=alert(1)>',
      color: '#2563eb',
      position: 'right',
    });
    expect(result).toContain('data-title="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"');
    expect(result).not.toContain('<img');
  });

  it('drops a colour the widget would ignore', () => {
    expect(customizeEmbedSnippet(SNIPPET, { title: '', color: 'red', position: 'right' })).toBe(
      SNIPPET,
    );
  });
});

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
